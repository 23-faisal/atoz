process.env.JWT_SECRET = "test-audit-secret";
process.env.AUTH_RATE_LIMIT_MAX = "1000";

import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import User from "../src/models/user.model.js";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let adminToken;
let customerToken;
let logSpy;

const sign = (user) =>
  jwt.sign(
    { _id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

  const admin = await User.create({
    name: "Audit Admin",
    email: "audit-admin@example.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = sign(admin);

  const customer = await User.create({
    name: "Audit Customer",
    email: "audit-customer@example.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = sign(customer);
}, 120000);

afterAll(async () => {
  logSpy?.mockRestore();
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(() => {
  logSpy.mockClear();
});

const auditEntries = () =>
  logSpy.mock.calls
    .map(([line]) => {
      try {
        return JSON.parse(String(line));
      } catch {
        return null;
      }
    })
    .filter((entry) => entry?.level === "audit");

describe("admin audit trail", () => {
  it("records an admin mutation with the actor and outcome", async () => {
    const response = await request(app)
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Audit Created",
        email: "audit-created@example.com",
        password: "secret123",
        role: "customer",
      });

    expect(response.status).toBe(201);

    const [entry] = auditEntries();

    expect(entry).toMatchObject({
      level: "audit",
      requestId: response.headers["x-request-id"],
      adminId: expect.any(String),
      method: "POST",
      path: "/api/admin/users",
      status: 201,
    });
  });

  it("records rejected admin input but stays silent for reads", async () => {
    const invalid = await request(app)
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "not-an-email" });

    expect(invalid.status).toBe(400);
    expect(auditEntries()).toHaveLength(1);
    expect(auditEntries()[0].status).toBe(400);

    logSpy.mockClear();

    const read = await request(app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(read.status).toBe(200);
    expect(auditEntries()).toHaveLength(0);
  });

  it("does not record customer or anonymous mutations", async () => {
    const customerWrite = await request(app)
      .post("/api/products/create-product")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({});

    expect(customerWrite.status).toBe(403);
    expect(auditEntries()).toHaveLength(0);

    const anonymousWrite = await request(app)
      .post("/api/products/create-product")
      .send({});

    expect(anonymousWrite.status).toBe(401);
    expect(auditEntries()).toHaveLength(0);
  });

  it("strips query strings from the audited path", async () => {
    const response = await request(app)
      .post("/api/admin/users?token=query-secret")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Audit Query",
        email: "audit-query@example.com",
        password: "secret123",
      });

    expect(response.status).toBe(201);

    const [entry] = auditEntries();

    expect(entry.path).toBe("/api/admin/users");
    expect(JSON.stringify(entry)).not.toContain("query-secret");
  });
});
