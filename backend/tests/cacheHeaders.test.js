import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

process.env.JWT_SECRET = "test-cache-secret";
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
let customerToken;
let adminToken;
let refreshCookie;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));

  const registration = await request(app).post("/api/users/register").send({
    name: "Cache Customer",
    email: "cache@example.com",
    password: "secret123",
  });

  customerToken = registration.body.token;
  refreshCookie = registration.headers["set-cookie"]
    .find((entry) => entry.startsWith("refreshToken="))
    .split(";")[0];

  const admin = await User.create({
    name: "Cache Admin",
    email: "cache-admin@example.com",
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

const asCustomer = (req) => req.set("Authorization", `Bearer ${customerToken}`);
const asAdmin = (req) => req.set("Authorization", `Bearer ${adminToken}`);

const expectNoStore = (response) => {
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.headers["pragma"]).toBe("no-cache");
};

describe("private response caching", () => {
  it("marks register, login, and refresh responses no-store", async () => {
    const login = await request(app).post("/api/users/login").send({
      email: "cache@example.com",
      password: "secret123",
    });
    expect(login.status).toBe(200);
    expectNoStore(login);

    const registration = await request(app).post("/api/users/register").send({
      name: "Second Cache Customer",
      email: "cache-second@example.com",
      password: "secret123",
    });
    expect(registration.status).toBe(201);
    expectNoStore(registration);

    const refreshed = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", refreshCookie);
    expect(refreshed.status).toBe(200);
    expectNoStore(refreshed);
  });

  it("marks profile and admin responses no-store", async () => {
    expectNoStore(await asCustomer(request(app).get("/api/users/profile")));
    expectNoStore(await asAdmin(request(app).get("/api/admin/users")));
  });

  it("marks cart, order, and wishlist responses no-store", async () => {
    expectNoStore(await request(app).get("/api/cart"));
    expectNoStore(await asCustomer(request(app).get("/api/orders")));
    expectNoStore(await asCustomer(request(app).get("/api/wishlist")));
  });

  it("keeps public product responses cacheable", async () => {
    const response = await request(app).get("/api/products/all-products");

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).not.toBe("no-store");
  });
});
