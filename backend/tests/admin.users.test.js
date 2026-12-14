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
} from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-admin-jwt-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let User;
let admin;
let adminToken;
let customerToken;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const listUsers = (query = "", token = adminToken) => {
  const agent = request(app).get(`/api/admin/users${query}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const seedUser = (overrides = {}) =>
  User.create({
    name: "Seed User",
    email: `seed-${new mongoose.Types.ObjectId()}@seed.com`,
    password: "hashed-password",
    role: "customer",
    ...overrides,
  });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  admin = await User.create({
    name: "Admin User",
    email: "admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = signToken(admin);

  const customer = await User.create({
    name: "Customer User",
    email: "customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await User.deleteMany({ email: /@seed\.com$/ });
});

describe("GET /api/admin/users", () => {
  it("requires authentication", async () => {
    const response = await listUsers("", null);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("forbids customers", async () => {
    const response = await listUsers("", customerToken);

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
  });

  it("returns users without password fields", async () => {
    await seedUser({ name: "Listed User", email: "listed@seed.com" });

    const response = await listUsers();

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.users)).toBe(true);
    expect(response.body.total).toBe(3);
    expect(response.body.users[0]).toHaveProperty("name");
    expect(response.body.users[0]).toHaveProperty("email");
    expect(response.body.users[0]).toHaveProperty("role");
    expect(response.body.users[0]).toHaveProperty("createdAt");
    response.body.users.forEach((user) => {
      expect(user).not.toHaveProperty("password");
    });
    expect(JSON.stringify(response.body)).not.toContain("hashed-password");
  });

  it("paginates the list", async () => {
    await Promise.all([
      seedUser({ name: "Page One", email: "page1@seed.com" }),
      seedUser({ name: "Page Two", email: "page2@seed.com" }),
      seedUser({ name: "Page Three", email: "page3@seed.com" }),
    ]);

    const response = await listUsers("?page=2&pageSize=2&search=Page");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(3);
    expect(response.body.page).toBe(2);
    expect(response.body.pageSize).toBe(2);
    expect(response.body.totalPages).toBe(2);
    expect(response.body.users).toHaveLength(1);
  });

  it("defaults to the first page and a bounded page size", async () => {
    const response = await listUsers();

    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(20);
  });

  it("filters by role", async () => {
    const response = await listUsers("?role=admin");

    expect(response.status).toBe(200);
    expect(response.body.users).toHaveLength(1);
    expect(response.body.users[0].role).toBe("admin");
  });

  it("searches names and emails case-insensitively", async () => {
    await seedUser({ name: "Searchable Alice", email: "alice@seed.com" });
    await seedUser({ name: "Bob", email: "searchable.bob@seed.com" });

    const response = await listUsers("?search=SEARCHABLE");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(2);
    const emails = response.body.users.map((user) => user.email);
    expect(emails).toEqual(
      expect.arrayContaining(["alice@seed.com", "searchable.bob@seed.com"])
    );
  });

  it("treats regex metacharacters in search literally", async () => {
    await seedUser({ name: "Literal User", email: "literal@seed.com" });

    const response = await listUsers("?search=%28.%2A%29");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
  });

  it("rejects an unknown role", async () => {
    const response = await listUsers("?role=editor");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects non-numeric pagination values", async () => {
    const response = await listUsers("?page=abc");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects an oversized page size", async () => {
    const response = await listUsers("?pageSize=101");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });
});
