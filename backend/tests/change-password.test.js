import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-password-secret";
process.env.SALT_ROUNDS = "4";
process.env.AUTH_RATE_LIMIT_MAX = "1000";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;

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

const cookieNamed = (response, name) => {
  const header = response.headers["set-cookie"];
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  const match = cookies.find((entry) => entry.startsWith(`${name}=`));

  return match ? match.split(";")[0] : null;
};

let counter = 0;

const register = async (password = "secret123") => {
  counter += 1;
  const email = `password-${counter}@example.com`;

  const response = await request(app).post("/api/users/register").send({
    name: "Password User",
    email,
    password,
  });

  return {
    email,
    password,
    token: response.body.token,
    refreshCookie: cookieNamed(response, "refreshToken"),
  };
};

const changePassword = ({ token, currentPassword, newPassword, body }) =>
  request(app)
    .post("/api/users/password")
    .set("Authorization", `Bearer ${token}`)
    .send(body ?? { currentPassword, newPassword });

describe("POST /api/users/password", () => {
  it("changes the password and signs the caller back in", async () => {
    const account = await register();

    const response = await changePassword({
      token: account.token,
      currentPassword: account.password,
      newPassword: "new-secret-123",
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: "Password updated successfully",
      user: { email: account.email },
    });
    expect(response.body.user).not.toHaveProperty("password");
    expect(response.body.token).toEqual(expect.any(String));
    expect(cookieNamed(response, "refreshToken")).toBeTruthy();

    const newLogin = await request(app).post("/api/users/login").send({
      email: account.email,
      password: "new-secret-123",
    });
    expect(newLogin.status).toBe(200);

    const oldLogin = await request(app).post("/api/users/login").send({
      email: account.email,
      password: account.password,
    });
    expect(oldLogin.status).toBe(401);
  });

  it("rejects a wrong current password without changing anything", async () => {
    const account = await register();

    const response = await changePassword({
      token: account.token,
      currentPassword: "not-the-password",
      newPassword: "new-secret-123",
    });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Current password is incorrect",
    });

    const login = await request(app).post("/api/users/login").send({
      email: account.email,
      password: account.password,
    });
    expect(login.status).toBe(200);
  });

  it("revokes other devices but keeps the caller signed in", async () => {
    const account = await register();

    // A second device signs in with the same credentials.
    const otherDevice = await request(app).post("/api/users/login").send({
      email: account.email,
      password: account.password,
    });
    const otherRefreshCookie = cookieNamed(otherDevice, "refreshToken");

    const response = await changePassword({
      token: account.token,
      currentPassword: account.password,
      newPassword: "new-secret-123",
    });

    expect(response.status).toBe(200);

    const callerRefresh = cookieNamed(response, "refreshToken");
    const callerRotation = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", callerRefresh);
    expect(callerRotation.status).toBe(200);

    const otherRotation = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", otherRefreshCookie);
    expect(otherRotation.status).toBe(401);

    const oldCookie = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", account.refreshCookie);
    expect(oldCookie.status).toBe(401);
  });

  it("rejects access tokens issued before the password change", async () => {
    const account = await register();
    const otherDevice = await request(app).post("/api/users/login").send({
      email: account.email,
      password: account.password,
    });

    const oldCallerProfile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${account.token}`);
    expect(oldCallerProfile.status).toBe(200);

    const response = await changePassword({
      token: account.token,
      currentPassword: account.password,
      newPassword: "new-secret-123",
    });
    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));

    for (const staleToken of [account.token, otherDevice.body.token]) {
      const profile = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${staleToken}`);
      expect(profile.status).toBe(401);
      expect(profile.body.message).toBe("Invalid or expired token");

      const cart = await request(app)
        .get("/api/cart")
        .set("Authorization", `Bearer ${staleToken}`);
      expect(cart.status).toBe(401);
      expect(cart.body.message).toBe("Invalid or expired token");
    }

    const freshProfile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${response.body.token}`);
    expect(freshProfile.status).toBe(200);
    expect(freshProfile.body.user.email).toBe(account.email);
  });

  it("requires both passwords and a long enough new password", async () => {
    const account = await register();

    const missing = await changePassword({ token: account.token, body: {} });
    expect(missing.status).toBe(400);

    const short = await changePassword({
      token: account.token,
      currentPassword: account.password,
      newPassword: "short",
    });
    expect(short.status).toBe(400);
    expect(JSON.stringify(short.body)).toContain(
      "New password must be at least 6 characters"
    );

    const unchanged = await changePassword({
      token: account.token,
      currentPassword: account.password,
      newPassword: account.password,
    });
    expect(unchanged.status).toBe(400);
    expect(JSON.stringify(unchanged.body)).toContain(
      "New password must be different from the current password"
    );
  });

  it("requires authentication", async () => {
    const response = await request(app).post("/api/users/password").send({
      currentPassword: "secret123",
      newPassword: "new-secret-123",
    });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });
  });
});
