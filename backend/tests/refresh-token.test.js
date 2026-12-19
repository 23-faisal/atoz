import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

process.env.JWT_SECRET = "test-refresh-secret";
process.env.SALT_ROUNDS = "4";
// Keep the auth rate limiter out of the way; this suite signs in repeatedly.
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

const setCookies = (response) => {
  const header = response.headers["set-cookie"];

  return Array.isArray(header) ? header : header ? [header] : [];
};

const cookieNamed = (response, name) => {
  const match = setCookies(response).find((entry) =>
    entry.startsWith(`${name}=`)
  );

  return match ? match.split(";")[0] : null;
};

const register = (email) =>
  request(app).post("/api/users/register").send({
    name: "Refresh User",
    email,
    password: "secret123",
  });

const login = (email) =>
  request(app).post("/api/users/login").send({
    email,
    password: "secret123",
  });

const refresh = (cookie) =>
  request(app).post("/api/users/refresh").set("Cookie", cookie);

describe("refresh session cookies", () => {
  it("sets an httpOnly refresh cookie on register and login", async () => {
    const registration = await register("refresh-cookie@example.com");

    expect(registration.status).toBe(201);

    const refreshCookie = setCookies(registration).find((entry) =>
      entry.startsWith("refreshToken=")
    );

    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toContain("HttpOnly");
    expect(refreshCookie).toContain("SameSite=Strict");
    expect(refreshCookie).toContain("Path=/api/users");
    expect(registration.body.refreshToken).toBeUndefined();
    expect(JSON.stringify(registration.body)).not.toContain("tokenHash");

    const signIn = await login("refresh-cookie@example.com");
    expect(signIn.status).toBe(200);
    expect(
      setCookies(signIn).some((entry) => entry.startsWith("refreshToken="))
    ).toBe(true);
  });
});

describe("POST /api/users/refresh", () => {
  it("rotates the session and rejects the used refresh token", async () => {
    const registration = await register("refresh-rotate@example.com");
    const oldCookie = cookieNamed(registration, "refreshToken");

    const rotated = await refresh(oldCookie);

    expect(rotated.status).toBe(200);
    expect(rotated.body.success).toBe(true);
    expect(rotated.body.user.email).toBe("refresh-rotate@example.com");
    expect(rotated.body.token).toBeDefined();
    expect(JSON.stringify(rotated.body)).not.toContain("tokenHash");

    const newCookie = cookieNamed(rotated, "refreshToken");
    expect(newCookie).toBeDefined();
    expect(newCookie).not.toBe(oldCookie);

    const profile = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${rotated.body.token}`);
    expect(profile.status).toBe(200);
    expect(profile.body.user.refreshTokens).toBeUndefined();

    const reused = await refresh(oldCookie);
    expect(reused.status).toBe(401);
    expect(reused.body.message).toBe("Invalid or expired refresh token");

    // The replacement token keeps the session usable.
    const nextRotation = await refresh(newCookie);
    expect(nextRotation.status).toBe(200);
  });

  it("requires a refresh cookie and rejects non-refresh credentials", async () => {
    const missing = await request(app).post("/api/users/refresh");
    expect(missing.status).toBe(401);
    expect(missing.body.message).toBe("Refresh token required");

    const unknown = await refresh("refreshToken=not-a-real-token");
    expect(unknown.status).toBe(401);
    expect(unknown.body.message).toBe("Invalid or expired refresh token");

    const registration = await register("refresh-wrong-type@example.com");
    const accessAsRefresh = await refresh(
      `refreshToken=${registration.body.token}`
    );
    expect(accessAsRefresh.status).toBe(401);

    const accessCookie = cookieNamed(registration, "token");
    const onlyAccessCookie = await refresh(accessCookie);
    expect(onlyAccessCookie.status).toBe(401);
  });

  it("rejects and prunes an expired session", async () => {
    const registration = await register("refresh-expired@example.com");
    const cookie = cookieNamed(registration, "refreshToken");

    await User.updateOne(
      { _id: registration.body.user._id },
      { $set: { "refreshTokens.$[].expiresAt": new Date(Date.now() - 1000) } }
    );

    const response = await refresh(cookie);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired refresh token");

    const user = await User.findById(registration.body.user._id).select(
      "+refreshTokens"
    );
    expect(user.refreshTokens).toHaveLength(0);
  });

  it("revokes the session on logout", async () => {
    const registration = await register("refresh-logout@example.com");
    const cookie = cookieNamed(registration, "refreshToken");

    const logout = await request(app)
      .post("/api/users/logout")
      .set("Cookie", cookie);

    expect(logout.status).toBe(200);

    const clearedRefresh = setCookies(logout).find((entry) =>
      entry.startsWith("refreshToken=;")
    );
    expect(clearedRefresh).toBeDefined();
    expect(clearedRefresh).toContain("Path=/api/users");

    const replay = await refresh(cookie);
    expect(replay.status).toBe(401);
  });

  it("keeps other devices signed in when one session rotates", async () => {
    const firstDevice = await register("refresh-devices@example.com");
    const firstCookie = cookieNamed(firstDevice, "refreshToken");

    const secondDevice = await login("refresh-devices@example.com");
    const secondCookie = cookieNamed(secondDevice, "refreshToken");

    expect(await refresh(firstCookie)).toMatchObject({ status: 200 });
    expect(await refresh(secondCookie)).toMatchObject({ status: 200 });
  });

  it("allows only one rotation when the same token is presented concurrently", async () => {
    const registration = await register("refresh-race@example.com");
    const cookie = cookieNamed(registration, "refreshToken");

    const responses = await Promise.all([refresh(cookie), refresh(cookie)]);
    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 401]);

    const winner = responses.find((response) => response.status === 200);
    const replacementCookie = cookieNamed(winner, "refreshToken");
    expect(replacementCookie).toBeDefined();

    const user = await User.findById(registration.body.user._id).select(
      "+refreshTokens"
    );
    expect(user.refreshTokens).toHaveLength(1);

    expect(await refresh(replacementCookie)).toMatchObject({ status: 200 });
  });

  it("caps stored sessions and drops the oldest one", async () => {
    const email = "refresh-cap@example.com";
    const registration = await register(email);
    const oldestCookie = cookieNamed(registration, "refreshToken");

    for (let index = 0; index < 10; index += 1) {
      const response = await login(email);
      expect(response.status).toBe(200);
    }

    const user = await User.findOne({ email }).select("+refreshTokens");
    expect(user.refreshTokens).toHaveLength(10);

    const response = await refresh(oldestCookie);
    expect(response.status).toBe(401);
  });
});
