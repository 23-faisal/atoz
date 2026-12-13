import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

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
let adminToken;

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

  const admin = await User.create({
    name: "Admin User",
    email: "admin@example.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = jwt.sign(
    { _id: admin._id, role: admin.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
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

describe("POST /api/users/register validation", () => {
  it("returns 400 with field details for missing fields", async () => {
    const response = await request(app).post("/api/users/register").send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.details.map((detail) => detail.field)).toEqual(
      expect.arrayContaining(["name", "email", "password"])
    );
  });

  it("returns 400 for an invalid email", async () => {
    const response = await request(app).post("/api/users/register").send({
      name: "Invalid Email",
      email: "not-an-email",
      password: "secret123",
    });

    expect(response.status).toBe(400);
    expect(response.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "email",
          message: "Please provide a valid email address",
        }),
      ])
    );
  });

  it("returns 400 for a short password", async () => {
    const response = await request(app).post("/api/users/register").send({
      name: "Short Password",
      email: "short@example.com",
      password: "12345",
    });

    expect(response.status).toBe(400);
    expect(response.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "password",
          message: "Password must be at least 6 characters",
        }),
      ])
    );
  });

  it("trims and lowercases the email on register and login", async () => {
    const registerResponse = await request(app)
      .post("/api/users/register")
      .send({
        name: "Mixed Case",
        email: "  MIXED@Example.COM ",
        password: "secret123",
      });

    expect(registerResponse.status).toBe(201);
    expect(registerResponse.body.user.email).toBe("mixed@example.com");

    const loginResponse = await request(app).post("/api/users/login").send({
      email: "MIXED@example.com",
      password: "secret123",
    });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.user.email).toBe("mixed@example.com");
  });

  it("rejects a duplicate email after normalization", async () => {
    const response = await request(app).post("/api/users/register").send({
      name: "Duplicate User",
      email: "COOKIE@example.com",
      password: "secret123",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("User already exists");
  });
});

describe("POST /api/users/login validation", () => {
  it.each([
    ["an invalid email", { email: "not-an-email", password: "secret123" }, "email"],
    ["a missing password", { email: "cookie@example.com" }, "password"],
  ])("returns 400 with field details for %s", async (_label, payload, field) => {
    const response = await request(app).post("/api/users/login").send(payload);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })])
    );
  });
});

describe("authorization status codes", () => {
  const createProduct = (token) => {
    const req = request(app)
      .post("/api/products/create-product")
      .send({ name: "Incomplete product" });

    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  it("returns 401 for missing credentials on an admin endpoint", async () => {
    const response = await createProduct();

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("returns 401 for an invalid token on an admin endpoint", async () => {
    const response = await createProduct("not.a.real.token");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });

  it("returns 403 for an authenticated customer on an admin endpoint", async () => {
    const response = await createProduct(bearerToken);

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/permission/i);
  });

  it("lets an admin pass the role check", async () => {
    const response = await createProduct(adminToken);

    // The payload is invalid, so Zod rejects it with 400 — but the role check passed.
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });
});
