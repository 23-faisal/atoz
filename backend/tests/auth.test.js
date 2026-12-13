import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-jwt-secret";
process.env.SALT_ROUNDS = "4";

// Use the locally cached MongoDB binary when available so tests run offline.
const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let authCookie;
let bearerToken;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));

  const registerResponse = await request(app)
    .post("/api/users/register")
    .send({
      name: "Cookie User",
      email: "cookie@example.com",
      password: "secret123",
    });

  expect(registerResponse.status).toBe(201);
  authCookie = registerResponse.headers["set-cookie"][0].split(";")[0];
  bearerToken = registerResponse.body.token;
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

const getProfile = () => request(app).get("/api/users/profile");

describe("GET /api/users/profile authentication", () => {
  it("authenticates with the httpOnly cookie", async () => {
    const response = await getProfile().set("Cookie", authCookie);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe("cookie@example.com");
  });

  it("authenticates with a Bearer token", async () => {
    const response = await getProfile().set(
      "Authorization",
      `Bearer ${bearerToken}`
    );

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe("cookie@example.com");
  });

  it("prefers the cookie when both transports are present", async () => {
    const response = await getProfile()
      .set("Cookie", authCookie)
      .set("Authorization", "Bearer not.a.real.token");

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe("cookie@example.com");
  });

  it("returns 401 when no credentials are provided", async () => {
    const response = await getProfile();

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Authentication required");
  });

  it("returns 401 for a malformed Authorization header", async () => {
    const response = await getProfile().set(
      "Authorization",
      "Basic dXNlcjpwYXNz"
    );

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("returns 401 for a tampered cookie", async () => {
    const tamperedCookie = authCookie.replace(/.$/, (char) =>
      char === "a" ? "b" : "a"
    );

    const response = await getProfile().set("Cookie", tamperedCookie);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });

  it("returns 401 for a tampered Bearer token", async () => {
    const response = await getProfile().set(
      "Authorization",
      "Bearer not.a.real.token"
    );

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });
});

describe("POST /api/users/logout", () => {
  it("clears the auth cookie and rejects the cleared session", async () => {
    const agent = request.agent(app);

    const loginResponse = await agent.post("/api/users/login").send({
      email: "cookie@example.com",
      password: "secret123",
    });
    expect(loginResponse.status).toBe(200);

    const beforeLogout = await agent.get("/api/users/profile");
    expect(beforeLogout.status).toBe(200);

    const logoutResponse = await agent.post("/api/users/logout");
    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.body.success).toBe(true);
    expect(logoutResponse.headers["set-cookie"][0]).toContain("token=;");

    const afterLogout = await agent.get("/api/users/profile");
    expect(afterLogout.status).toBe(401);
  });
});
