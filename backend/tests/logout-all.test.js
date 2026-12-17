import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

process.env.JWT_SECRET = "test-logout-all-secret";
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

const registerAccount = async () => {
  counter += 1;
  const email = `logout-all-${counter}@example.com`;
  const response = await request(app).post("/api/users/register").send({
    name: "Logout All User",
    email,
    password: "secret123",
  });

  return {
    email,
    password: "secret123",
    token: response.body.token,
    refreshCookie: cookieNamed(response, "refreshToken"),
  };
};

const login = (email, password) =>
  request(app).post("/api/users/login").send({ email, password });

const logoutAll = (token) =>
  request(app)
    .post("/api/users/logout-all")
    .set("Authorization", `Bearer ${token}`);

describe("POST /api/users/logout-all", () => {
  it("revokes every refresh session for the caller and clears cookies", async () => {
    const account = await registerAccount();
    const secondDevice = await login(account.email, account.password);
    const thirdDevice = await login(account.email, account.password);
    const secondCookie = cookieNamed(secondDevice, "refreshToken");
    const thirdCookie = cookieNamed(thirdDevice, "refreshToken");

    const response = await logoutAll(account.token);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "User logged out of all sessions successfully",
    });
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(cookieNamed(response, "token")).toBe("token=");
    expect(cookieNamed(response, "refreshToken")).toBe("refreshToken=");
    expect(response.headers["set-cookie"].join(";").toLowerCase()).toContain(
      "expires=thu, 01 jan 1970"
    );

    for (const cookie of [
      account.refreshCookie,
      secondCookie,
      thirdCookie,
    ]) {
      const refresh = await request(app)
        .post("/api/users/refresh")
        .set("Cookie", cookie);
      expect(refresh.status).toBe(401);
    }

    const stored = await User.findOne({ email: account.email }).select(
      "+refreshTokens"
    );
    expect(stored.refreshTokens).toHaveLength(0);
    expect(stored.tokenVersion).toBe(1);

    // Access tokens issued before logout-all are rejected immediately on both
    // required and optional authentication routes.
    for (const token of [
      account.token,
      secondDevice.body.token,
      thirdDevice.body.token,
    ]) {
      const profile = await request(app)
        .get("/api/users/profile")
        .set("Authorization", `Bearer ${token}`);
      expect(profile.status).toBe(401);
      expect(profile.body.message).toBe("Invalid or expired token");

      const cart = await request(app)
        .get("/api/cart")
        .set("Authorization", `Bearer ${token}`);
      expect(cart.status).toBe(401);
      expect(cart.body.message).toBe("Invalid or expired token");
    }

    const repeated = await logoutAll(account.token);
    expect(repeated.status).toBe(401);

    // Signing in again issues a token at the new version and works normally.
    const freshLogin = await login(account.email, account.password);
    expect(freshLogin.status).toBe(200);
    const freshProfile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${freshLogin.body.token}`);
    expect(freshProfile.status).toBe(200);
  });

  it("does not affect another user's sessions or access tokens", async () => {
    const account = await registerAccount();
    const otherAccount = await registerAccount();

    const response = await logoutAll(account.token);
    expect(response.status).toBe(200);

    const otherRefresh = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", otherAccount.refreshCookie);
    expect(otherRefresh.status).toBe(200);

    const otherProfile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${otherAccount.token}`);
    expect(otherProfile.status).toBe(200);
  });

  it("requires authentication and leaves sessions untouched", async () => {
    const account = await registerAccount();

    const response = await request(app).post("/api/users/logout-all");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });

    const refresh = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", account.refreshCookie);
    expect(refresh.status).toBe(200);
  });
});
