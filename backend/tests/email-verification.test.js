import crypto from "node:crypto";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

process.env.JWT_SECRET = "test-email-verification-secret";
process.env.SALT_ROUNDS = "4";
process.env.AUTH_RATE_LIMIT_MAX = "1000";
process.env.CLIENT_URL = "https://shop.example.com/";
process.env.RESEND_API_KEY = "re_test_key";
process.env.EMAIL_FROM = "AtoZ <no-reply@example.com>";

const { sendVerificationEmailMock } = vi.hoisted(() => ({
  sendVerificationEmailMock: vi.fn(),
}));

vi.mock("../src/services/email.service.js", async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    sendVerificationEmail: sendVerificationEmailMock,
  };
});

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

const RESEND_MESSAGE =
  "If your email needs verification, a verification email has been sent";
const INVALID_TOKEN_MESSAGE = "Invalid or expired verification token";

let app;
let mongo;
let counter = 0;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(() => {
  sendVerificationEmailMock.mockReset();
  sendVerificationEmailMock.mockResolvedValue({
    id: "email-1",
    skipped: false,
  });
});

const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");

const registerAccount = async () => {
  counter += 1;
  const email = `email-verification-${counter}@example.com`;

  const response = await request(app).post("/api/users/register").send({
    name: "Verify User",
    email,
    password: "secret123",
  });

  return {
    email,
    response,
    accessToken: response.body.token,
  };
};

const lastEmailPayload = (index = -1) =>
  sendVerificationEmailMock.mock.calls.at(index)?.[0];

const tokenFromPayload = (payload) => {
  const url = new URL(payload.verificationUrl);

  expect(url.origin).toBe("https://shop.example.com");
  expect(url.pathname).toBe("/verify-email");

  return url.searchParams.get("token");
};

const lastVerificationToken = (index = -1) =>
  tokenFromPayload(lastEmailPayload(index));

const storedUserWithToken = (email) =>
  User.findOne({ email }).select(
    "+emailVerificationTokenHash +emailVerificationTokenExpiresAt"
  );

const verifyEmail = (token) =>
  request(app).post("/api/users/verify-email").send({ token });

const resendVerification = (token) => {
  const req = request(app).post("/api/users/resend-verification");

  return token ? req.set("Authorization", `Bearer ${token}`) : req;
};

describe("registration verification email", () => {
  it("sends a verification email with a hashed 24-hour token", async () => {
    const { email, response } = await registerAccount();

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      email,
      emailVerified: false,
    });
    expect(response.body.user).not.toHaveProperty(
      "emailVerificationTokenHash"
    );
    expect(response.body.user).not.toHaveProperty(
      "emailVerificationTokenExpiresAt"
    );

    expect(sendVerificationEmailMock).toHaveBeenCalledTimes(1);
    const payload = lastEmailPayload();
    expect(payload).toMatchObject({
      to: email,
      name: "Verify User",
      expiresInHours: 24,
    });

    const rawToken = tokenFromPayload(payload);
    expect(rawToken).toEqual(expect.any(String));
    expect(rawToken.length).toBeGreaterThan(20);
    expect(JSON.stringify(response.body)).not.toContain(rawToken);

    const stored = await storedUserWithToken(email);
    expect(stored.emailVerified).toBe(false);
    expect(stored.emailVerificationTokenHash).toBe(sha256(rawToken));
    expect(stored.emailVerificationTokenHash).not.toBe(rawToken);

    const remainingMs =
      stored.emailVerificationTokenExpiresAt.getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(23 * 60 * 60 * 1000);
    expect(remainingMs).toBeLessThanOrEqual(24 * 60 * 60 * 1000 + 5000);
  });

  it("keeps registration successful when email delivery fails", async () => {
    sendVerificationEmailMock.mockRejectedValueOnce(new Error("provider down"));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const { email, response } = await registerAccount();

      expect(response.status).toBe(201);
      expect(response.body.token).toEqual(expect.any(String));
      expect(sendVerificationEmailMock).toHaveBeenCalledTimes(1);

      const rawToken = lastVerificationToken();
      expect(warnSpy).toHaveBeenCalledTimes(1);

      const logged = warnSpy.mock.calls
        .map(([line]) => String(line))
        .join("\n");
      expect(logged).toContain('"event":"email_delivery_failed"');
      expect(logged).toContain('"type":"email_verification"');
      expect(logged).not.toContain(rawToken);
      expect(logged).not.toContain(email);
      expect(logged).not.toContain("/verify-email?token=");

      const stored = await storedUserWithToken(email);
      expect(stored.emailVerificationTokenHash).toBe(sha256(rawToken));
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe("POST /api/users/verify-email", () => {
  it("verifies an unexpired token once and clears it", async () => {
    const { email, accessToken } = await registerAccount();
    const rawToken = lastVerificationToken();

    const response = await verifyEmail(rawToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Email verified successfully",
    });
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(JSON.stringify(response.body)).not.toContain(rawToken);

    const stored = await storedUserWithToken(email);
    expect(stored.emailVerified).toBe(true);
    expect(stored.emailVerificationTokenHash).toBeUndefined();
    expect(stored.emailVerificationTokenExpiresAt).toBeUndefined();

    const profile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(profile.status).toBe(200);
    expect(profile.body.user.emailVerified).toBe(true);

    const reused = await verifyEmail(rawToken);
    expect(reused.status).toBe(400);
    expect(reused.body).toEqual({
      success: false,
      message: INVALID_TOKEN_MESSAGE,
    });
  });

  it("rejects invalid tokens with the same generic error", async () => {
    const response = await verifyEmail("not-a-real-verification-token");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: INVALID_TOKEN_MESSAGE,
    });
  });

  it("rejects expired tokens without marking the account verified", async () => {
    const { email } = await registerAccount();
    const rawToken = lastVerificationToken();

    await User.updateOne(
      { email },
      { $set: { emailVerificationTokenExpiresAt: new Date(Date.now() - 1000) } }
    );

    const response = await verifyEmail(rawToken);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: INVALID_TOKEN_MESSAGE,
    });

    const stored = await storedUserWithToken(email);
    expect(stored.emailVerified).toBe(false);
  });

  it("returns validation details when the token is missing", async () => {
    const response = await request(app)
      .post("/api/users/verify-email")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "token",
          message: "Verification token is required",
        }),
      ])
    );
  });
});

describe("POST /api/users/resend-verification", () => {
  it("requires authentication", async () => {
    const response = await resendVerification();

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      success: false,
      message: "Authentication required",
    });
    expect(sendVerificationEmailMock).not.toHaveBeenCalled();
  });

  it("invalidates the previous token and resends a fresh link", async () => {
    const { email, accessToken } = await registerAccount();
    const oldToken = lastVerificationToken(0);
    sendVerificationEmailMock.mockClear();

    const response = await resendVerification(accessToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: RESEND_MESSAGE,
    });
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(sendVerificationEmailMock).toHaveBeenCalledTimes(1);

    const payload = lastEmailPayload(0);
    expect(payload.to).toBe(email);
    const newToken = tokenFromPayload(payload);
    expect(newToken).not.toBe(oldToken);

    const stored = await storedUserWithToken(email);
    expect(stored.emailVerificationTokenHash).toBe(sha256(newToken));
    expect(stored.emailVerificationTokenHash).not.toBe(sha256(oldToken));

    const oldAttempt = await verifyEmail(oldToken);
    expect(oldAttempt.status).toBe(400);
    expect(oldAttempt.body.message).toBe(INVALID_TOKEN_MESSAGE);

    const newAttempt = await verifyEmail(newToken);
    expect(newAttempt.status).toBe(200);
    expect(newAttempt.body.success).toBe(true);
  });

  it("does not resend or mint a token for a verified account", async () => {
    const { email, accessToken } = await registerAccount();
    const rawToken = lastVerificationToken();

    expect((await verifyEmail(rawToken)).status).toBe(200);
    sendVerificationEmailMock.mockClear();

    const response = await resendVerification(accessToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: RESEND_MESSAGE,
    });
    expect(sendVerificationEmailMock).not.toHaveBeenCalled();

    const stored = await storedUserWithToken(email);
    expect(stored.emailVerified).toBe(true);
    expect(stored.emailVerificationTokenHash).toBeUndefined();
    expect(stored.emailVerificationTokenExpiresAt).toBeUndefined();
  });

  it("tolerates delivery failure while keeping the new token valid", async () => {
    const { email, accessToken } = await registerAccount();
    const oldToken = lastVerificationToken();
    sendVerificationEmailMock.mockClear();
    sendVerificationEmailMock.mockRejectedValueOnce(new Error("provider down"));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const response = await resendVerification(accessToken);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: RESEND_MESSAGE,
      });

      const newToken = lastVerificationToken(0);
      expect(newToken).not.toBe(oldToken);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      const logged = warnSpy.mock.calls
        .map(([line]) => String(line))
        .join("\n");
      expect(logged).toContain('"event":"email_delivery_failed"');
      expect(logged).not.toContain(newToken);
      expect(logged).not.toContain(email);

      const stored = await storedUserWithToken(email);
      expect(stored.emailVerificationTokenHash).toBe(sha256(newToken));
      expect((await verifyEmail(oldToken)).status).toBe(400);
      expect((await verifyEmail(newToken)).status).toBe(200);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
