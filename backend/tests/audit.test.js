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

    expect(indexKeys).toContainEqual({ createdAt: -1, _id: -1 });
    expect(indexKeys).toContainEqual({ admin: 1, createdAt: -1, _id: -1 });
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

const seedAuditLogs = (entries) =>
  AuditLog.collection.insertMany(
    entries.map((entry) => ({
      requestId: entry.requestId ?? "req-default",
      admin: new mongoose.Types.ObjectId(entry.admin ?? adminId),
      method: entry.method ?? "POST",
      path: entry.path ?? "/api/admin/users",
      status: entry.status ?? 201,
      createdAt: new Date(entry.createdAt ?? "2026-01-10T12:00:00.000Z"),
    }))
  );

const listAuditLogs = (query = "", token = adminToken) => {
  const agent = request(app).get(`/api/admin/audit-logs${query}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

describe("GET /api/admin/audit-logs", () => {
  it("requires an admin", async () => {
    const anonymous = await listAuditLogs("", null);
    expect(anonymous.status).toBe(401);

    const customer = await listAuditLogs("", customerToken);
    expect(customer.status).toBe(403);
  });

  it("lists audit logs newest first with populated admin details", async () => {
    await seedAuditLogs([
      { requestId: "req-old", createdAt: "2026-01-10T08:00:00.000Z" },
      { requestId: "req-mid", createdAt: "2026-01-11T08:00:00.000Z" },
      { requestId: "req-new", createdAt: "2026-01-12T08:00:00.000Z" },
    ]);

    const response = await listAuditLogs();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: "Audit logs fetched successfully",
      total: 3,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });
    expect(response.body.auditLogs.map((entry) => entry.requestId)).toEqual([
      "req-new",
      "req-mid",
      "req-old",
    ]);
    expect(response.body.auditLogs[0].admin).toMatchObject({
      name: "Audit Admin",
      email: "audit-admin@example.com",
    });
    expect(response.body.auditLogs[0].admin).not.toHaveProperty("password");
    expect(JSON.stringify(response.body)).not.toContain("hashed-password");
  });

  it("paginates the audit log list", async () => {
    await seedAuditLogs([
      { requestId: "req-old", createdAt: "2026-01-10T08:00:00.000Z" },
      { requestId: "req-mid", createdAt: "2026-01-11T08:00:00.000Z" },
      { requestId: "req-new", createdAt: "2026-01-12T08:00:00.000Z" },
    ]);

    const response = await listAuditLogs("?page=2&pageSize=2");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      total: 3,
      page: 2,
      pageSize: 2,
      totalPages: 2,
    });
    expect(response.body.auditLogs).toHaveLength(1);
    expect(response.body.auditLogs[0].requestId).toBe("req-old");
  });

  it("filters by admin and creation date range", async () => {
    const otherAdmin = await User.create({
      name: "Other Audit Admin",
      email: "other-audit-admin@example.com",
      password: "hashed-password",
      role: "admin",
    });

    await seedAuditLogs([
      {
        requestId: "target-early",
        admin: adminId,
        createdAt: "2026-01-05T12:00:00.000Z",
      },
      {
        requestId: "target-late",
        admin: adminId,
        createdAt: "2026-01-15T12:00:00.000Z",
      },
      {
        requestId: "other-admin",
        admin: String(otherAdmin._id),
        createdAt: "2026-01-10T12:00:00.000Z",
      },
    ]);

    const response = await listAuditLogs(
      `?admin=${adminId}&from=2026-01-01T00:00:00.000Z&to=2026-01-10T23:59:59.999Z`
    );

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.auditLogs).toHaveLength(1);
    expect(response.body.auditLogs[0].requestId).toBe("target-early");
  });

  it("rejects invalid filters and pagination", async () => {
    const queries = [
      "?admin=not-an-object-id",
      "?from=not-a-date",
      "?from=2026-01-10T00:00:00.000Z&to=2026-01-01T00:00:00.000Z",
      "?page=abc",
      "?pageSize=101",
    ];

    for (const query of queries) {
      const response = await listAuditLogs(query);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        success: false,
        message: "Validation failed",
      });
      expect(Array.isArray(response.body.details)).toBe(true);
    }
  });
});
