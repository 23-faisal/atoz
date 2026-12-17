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
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

process.env.JWT_SECRET = "test-password-reset-secret";
process.env.SALT_ROUNDS = "4";
process.env.AUTH_RATE_LIMIT_MAX = "1000";
process.env.CLIENT_URL = "https://shop.example.com/";
process.env.RESEND_API_KEY = "re_test_key";
process.env.EMAIL_FROM = "AtoZ <no-reply@example.com>";

const { sendPasswordResetEmailMock, sendVerificationEmailMock } = vi.hoisted(
  () => ({
    sendPasswordResetEmailMock: vi.fn(),
    sendVerificationEmailMock: vi.fn(),
  })
);

vi.mock("../src/services/email.service.js", async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    sendPasswordResetEmail: sendPasswordResetEmailMock,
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

const FORGOT_MESSAGE =
  "If an account exists for that email, a password reset link has been sent";
const INVALID_RESET_TOKEN_MESSAGE = "Invalid or expired password reset token";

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
    id: "verification-email-1",
    skipped: false,
  });
  sendPasswordResetEmailMock.mockReset();
  sendPasswordResetEmailMock.mockResolvedValue({
    id: "reset-email-1",
    skipped: false,
  });
});

const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");

const cookieNamed = (response, name) => {
  const header = response.headers["set-cookie"];
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  const match = cookies.find((entry) => entry.startsWith(`${name}=`));

  return match ? match.split(";")[0] : null;
};

const registerAccount = async () => {
  counter += 1;
  const email = `password-reset-${counter}@example.com`;
  const password = "secret123";

  const response = await request(app).post("/api/users/register").send({
    name: "Reset User",
    email,
    password,
  });

  return {
    email,
    password,
    accessToken: response.body.token,
    refreshCookie: cookieNamed(response, "refreshToken"),
  };
};

const login = (email, password) =>
  request(app).post("/api/users/login").send({ email, password });

const refresh = (cookie) =>
  request(app).post("/api/users/refresh").set("Cookie", cookie);

const forgotPassword = (email) =>
  request(app).post("/api/users/forgot-password").send({ email });

const resetPassword = (token, newPassword) => {
  const body = {};

  if (token !== undefined) {
    body.token = token;
  }
  if (newPassword !== undefined) {
    body.newPassword = newPassword;
  }

  return request(app).post("/api/users/reset-password").send(body);
};

const lastResetPayload = (index = -1) =>
  sendPasswordResetEmailMock.mock.calls.at(index)?.[0];

const tokenFromPayload = (payload) => {
  const url = new URL(payload.resetUrl);

  expect(url.origin).toBe("https://shop.example.com");
  expect(url.pathname).toBe("/reset-password");

  return url.searchParams.get("token");
};

const lastResetToken = (index = -1) =>
  tokenFromPayload(lastResetPayload(index));

const storedUserWithResetToken = (email) =>
  User.findOne({ email }).select(
    "+passwordResetTokenHash +passwordResetTokenExpiresAt"
  );

describe("POST /api/users/forgot-password", () => {
  it("emails a hashed 30-minute token only for a known account and returns a generic response", async () => {
    const { email } = await registerAccount();

    const known = await forgotPassword(`  ${email.toUpperCase()} `);

    expect(known.status).toBe(200);
    expect(known.body).toEqual({
      success: true,
      message: FORGOT_MESSAGE,
    });
    expect(known.headers["cache-control"]).toContain("no-store");

    expect(sendPasswordResetEmailMock).toHaveBeenCalledTimes(1);
    const payload = lastResetPayload();
    expect(payload).toMatchObject({
      to: email,
      name: "Reset User",
      expiresInMinutes: 30,
    });

    const rawToken = tokenFromPayload(payload);
    expect(rawToken).toEqual(expect.any(String));
    expect(rawToken.length).toBeGreaterThan(20);
    expect(JSON.stringify(known.body)).not.toContain(rawToken);

    const stored = await storedUserWithResetToken(email);
    expect(stored.passwordResetTokenHash).toBe(sha256(rawToken));
    expect(stored.passwordResetTokenHash).not.toBe(rawToken);

    const remainingMs =
      stored.passwordResetTokenExpiresAt.getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(29 * 60 * 1000);
    expect(remainingMs).toBeLessThanOrEqual(30 * 60 * 1000 + 5000);

    const unknown = await forgotPassword("missing-account@example.com");

    expect(unknown.status).toBe(200);
    expect(unknown.body).toEqual(known.body);
    expect(sendPasswordResetEmailMock).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed forgot-password payloads", async () => {
    const missing = await request(app)
      .post("/api/users/forgot-password")
      .send({});

    expect(missing.status).toBe(400);
    expect(missing.body.message).toBe("Validation failed");
    expect(missing.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "email",
          message: "Email is required",
        }),
      ])
    );

    const invalid = await forgotPassword("not-an-email");

    expect(invalid.status).toBe(400);
    expect(invalid.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "email",
          message: "Please provide a valid email address",
        }),
      ])
    );
    expect(sendPasswordResetEmailMock).not.toHaveBeenCalled();
  });

  it("replaces the previous reset token on repeated requests", async () => {
    const { email } = await registerAccount();

    expect((await forgotPassword(email)).status).toBe(200);
    const oldToken = lastResetToken(0);
    sendPasswordResetEmailMock.mockClear();

    expect((await forgotPassword(email)).status).toBe(200);
    const newToken = lastResetToken(0);

    expect(newToken).not.toBe(oldToken);
    const stored = await storedUserWithResetToken(email);
    expect(stored.passwordResetTokenHash).toBe(sha256(newToken));
    expect(stored.passwordResetTokenHash).not.toBe(sha256(oldToken));

    const oldAttempt = await resetPassword(oldToken, "new-secret-123");
    expect(oldAttempt.status).toBe(400);
    expect(oldAttempt.body).toEqual({
      success: false,
      message: INVALID_RESET_TOKEN_MESSAGE,
    });
  });

  it("tolerates email delivery failure with the generic response", async () => {
    const { email } = await registerAccount();
    sendPasswordResetEmailMock.mockRejectedValueOnce(
      new Error("provider down")
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const response = await forgotPassword(email);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: FORGOT_MESSAGE,
      });

      const rawToken = lastResetToken();
      expect(warnSpy).toHaveBeenCalledTimes(1);

      const logged = warnSpy.mock.calls
        .map(([line]) => String(line))
        .join("\n");
      expect(logged).toContain('"event":"email_delivery_failed"');
      expect(logged).toContain('"type":"password_reset"');
      expect(logged).not.toContain(rawToken);
      expect(logged).not.toContain(email);
      expect(logged).not.toContain("/reset-password?token=");

      const stored = await storedUserWithResetToken(email);
      expect(stored.passwordResetTokenHash).toBe(sha256(rawToken));
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe("POST /api/users/reset-password", () => {
  it("updates the password, revokes every session, consumes the token, and rejects old tokens", async () => {
    const account = await registerAccount();
    const secondDevice = await login(account.email, account.password);
    expect(secondDevice.status).toBe(200);
    const secondRefreshCookie = cookieNamed(secondDevice, "refreshToken");

    expect((await forgotPassword(account.email)).status).toBe(200);
    const rawToken = lastResetToken();

    const response = await resetPassword(rawToken, "new-secret-123");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Password reset successfully",
    });
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(cookieNamed(response, "token")).toBe("token=");
    expect(cookieNamed(response, "refreshToken")).toBe("refreshToken=");

    const stored = await User.findOne({ email: account.email }).select(
      "+refreshTokens +passwordResetTokenHash +passwordResetTokenExpiresAt"
    );
    expect(bcrypt.compareSync("new-secret-123", stored.password)).toBe(true);
    expect(bcrypt.compareSync(account.password, stored.password)).toBe(false);
    expect(stored.refreshTokens).toHaveLength(0);
    expect(stored.tokenVersion).toBe(1);
    expect(stored.passwordResetTokenHash).toBeUndefined();
    expect(stored.passwordResetTokenExpiresAt).toBeUndefined();

    for (const token of [account.accessToken, secondDevice.body.token]) {
      const profile = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${token}`);
      expect(profile.status).toBe(401);
      expect(profile.body.message).toBe("Invalid or expired token");
    }

    for (const cookie of [account.refreshCookie, secondRefreshCookie]) {
      const rotation = await refresh(cookie);
      expect(rotation.status).toBe(401);
    }

    const oldLogin = await login(account.email, account.password);
    expect(oldLogin.status).toBe(401);

    const newLogin = await login(account.email, "new-secret-123");
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toEqual(expect.any(String));

    const newProfile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${newLogin.body.token}`);
    expect(newProfile.status).toBe(200);
    expect(newProfile.body.user.email).toBe(account.email);

    const reused = await resetPassword(rawToken, "another-secret-123");
    expect(reused.status).toBe(400);
    expect(reused.body).toEqual({
      success: false,
      message: INVALID_RESET_TOKEN_MESSAGE,
    });
  });

  it("rejects expired tokens without changing the password or sessions", async () => {
    const account = await registerAccount();
    expect((await forgotPassword(account.email)).status).toBe(200);
    const rawToken = lastResetToken();

    await User.updateOne(
      { email: account.email },
      { $set: { passwordResetTokenExpiresAt: new Date(Date.now() - 1000) } }
    );

    const response = await resetPassword(rawToken, "new-secret-123");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: INVALID_RESET_TOKEN_MESSAGE,
    });

    const stored = await User.findOne({ email: account.email }).select(
      "+refreshTokens"
    );
    expect(bcrypt.compareSync(account.password, stored.password)).toBe(true);
    expect(stored.tokenVersion).toBe(0);
    expect(stored.refreshTokens.length).toBeGreaterThan(0);

    const oldLogin = await login(account.email, account.password);
    expect(oldLogin.status).toBe(200);
  });

  it("rejects invalid tokens and validates the token and password fields", async () => {
    const invalid = await resetPassword(
      "not-a-real-password-reset-token",
      "new-secret-123"
    );

    expect(invalid.status).toBe(400);
    expect(invalid.body).toEqual({
      success: false,
      message: INVALID_RESET_TOKEN_MESSAGE,
    });

    const missingToken = await resetPassword(undefined, "new-secret-123");

    expect(missingToken.status).toBe(400);
    expect(missingToken.body.message).toBe("Validation failed");
    expect(missingToken.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "token",
          message: "Password reset token is required",
        }),
      ])
    );

    const account = await registerAccount();
    expect((await forgotPassword(account.email)).status).toBe(200);
    const rawToken = lastResetToken();

    const weak = await resetPassword(rawToken, "12345");

    expect(weak.status).toBe(400);
    expect(weak.body.message).toBe("Validation failed");
    expect(weak.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "newPassword",
          message: "New password must be at least 6 characters",
        }),
      ])
    );

    // Validation failures must not consume the token.
    const stored = await storedUserWithResetToken(account.email);
    expect(stored.passwordResetTokenHash).toBe(sha256(rawToken));

    const valid = await resetPassword(rawToken, "new-secret-123");
    expect(valid.status).toBe(200);
  });
});
