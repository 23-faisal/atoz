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
import AuditLog from "../src/models/auditLog.model.js";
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
let adminId;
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
  adminId = String(admin._id);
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

beforeEach(async () => {
  logSpy.mockClear();
  await AuditLog.deleteMany({});
});

const waitForAuditEntries = async (count) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const entries = await AuditLog.find().sort({ createdAt: -1 });
    if (entries.length >= count) {
      return entries;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  return AuditLog.find().sort({ createdAt: -1 });
};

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

    const [persisted] = await waitForAuditEntries(1);
    expect(persisted).toMatchObject({
      requestId: response.headers["x-request-id"],
      method: "POST",
      path: "/api/admin/users",
      status: 201,
    });
    expect(String(persisted.admin)).toBe(adminId);
    expect(persisted.createdAt).toBeInstanceOf(Date);
  });

  it("indexes the audit trail for newest-first and per-admin queries", () => {
    const indexKeys = AuditLog.schema.indexes().map(([keys]) => keys);

    expect(indexKeys).toContainEqual({ createdAt: -1 });
    expect(indexKeys).toContainEqual({ admin: 1, createdAt: -1 });
  });

  it("records rejected admin input but stays silent for reads", async () => {
    const invalid = await request(app)
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "not-an-email" });

    expect(invalid.status).toBe(400);
    expect(auditEntries()).toHaveLength(1);
    expect(auditEntries()[0].status).toBe(400);

    const [persisted] = await waitForAuditEntries(1);
    expect(persisted).toMatchObject({
      method: "POST",
      path: "/api/admin/users",
      status: 400,
    });

    logSpy.mockClear();

    const read = await request(app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(read.status).toBe(200);
    expect(auditEntries()).toHaveLength(0);
    expect(await AuditLog.countDocuments()).toBe(1);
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
    expect(await AuditLog.countDocuments()).toBe(0);
  });

  it("keeps the response and stdout trail when persistence fails", async () => {
    const createSpy = vi
      .spyOn(AuditLog, "create")
      .mockRejectedValueOnce(new Error("db write failed"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await request(app)
        .post("/api/admin/users")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Audit Failure",
          email: "audit-failure@example.com",
          password: "secret123",
        });

      expect(response.status).toBe(201);
      expect(auditEntries()).toHaveLength(1);

      for (let attempt = 0; attempt < 100 && !errorSpy.mock.calls.length; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      expect(errorSpy).toHaveBeenCalled();
      const failure = JSON.parse(String(errorSpy.mock.calls[0][0]));
      expect(failure).toMatchObject({
        level: "error",
        event: "audit_persist_failed",
        requestId: response.headers["x-request-id"],
        message: "db write failed",
      });
    } finally {
      createSpy.mockRestore();
      errorSpy.mockRestore();
    }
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

    const [persisted] = await waitForAuditEntries(1);
    expect(persisted.path).toBe("/api/admin/users");
    expect(JSON.stringify(persisted)).not.toContain("query-secret");
  });
});
