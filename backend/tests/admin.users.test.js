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
  vi,
} from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-admin-jwt-secret";
process.env.SALT_ROUNDS = "4";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let Cart;
let User;
let deleteUserController;
let admin;
let adminToken;
let customer;
let customerToken;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const listUsers = (query = "", token = adminToken) => {
  const agent = request(app).get(`/api/admin/users${query}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const patchRole = (userId, body, token = adminToken) => {
  const agent = request(app)
    .patch(`/api/admin/users/${userId}/role`)
    .send(body);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const deleteUserRequest = (userId, token = adminToken) => {
  const agent = request(app).delete(`/api/admin/users/${userId}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const createUserRequest = (body, token = adminToken) => {
  const agent = request(app).post("/api/admin/users").send(body);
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
  ({ default: Cart } = await import("../src/models/cart.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));
  ({ default: deleteUserController } = await import(
    "../src/controllers/admin/deleteUser.controller.js"
  ));

  admin = await User.create({
    name: "Admin User",
    email: "admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = signToken(admin);

  customer = await User.create({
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
  // Role tests mutate these accounts; restore them for every test.
  await User.updateOne({ _id: admin._id }, { role: "admin" });
  await User.updateOne({ _id: customer._id }, { role: "customer" });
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

describe("PATCH /api/admin/users/:id/role", () => {
  it("requires authentication", async () => {
    const response = await patchRole(customer._id, { role: "admin" }, null);

    expect(response.status).toBe(401);
  });

  it("forbids non-admins", async () => {
    const response = await patchRole(
      customer._id,
      { role: "admin" },
      customerToken
    );

    expect(response.status).toBe(403);
    expect((await User.findById(customer._id)).role).toBe("customer");
  });

  it("rejects an unknown role", async () => {
    const response = await patchRole(customer._id, { role: "editor" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect((await User.findById(customer._id)).role).toBe("customer");
  });

  it("requires a role in the body", async () => {
    const response = await patchRole(customer._id, {});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("returns 404 for a malformed or unknown user id", async () => {
    const malformed = await patchRole("not-an-id", { role: "admin" });
    const unknown = await patchRole(
      new mongoose.Types.ObjectId().toString(),
      { role: "admin" }
    );

    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("User not found");
    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe("User not found");
  });

  it("promotes a customer to admin without exposing the password", async () => {
    const response = await patchRole(customer._id, { role: "admin" });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("User role updated successfully");
    expect(response.body.user).toMatchObject({
      _id: customer._id.toString(),
      role: "admin",
      email: "customer@atoz.com",
    });
    expect(response.body.user).not.toHaveProperty("password");
    expect((await User.findById(customer._id)).role).toBe("admin");
  });

  it("treats setting the current role as a no-op", async () => {
    const response = await patchRole(customer._id, { role: "customer" });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("User role unchanged");
    expect(response.body.user.role).toBe("customer");
  });

  it("demotes an admin when another admin remains", async () => {
    await seedUser({
      name: "Second Admin",
      email: "second-admin@seed.com",
      role: "admin",
    });

    const response = await patchRole(admin._id, { role: "customer" });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("customer");
    expect((await User.findById(admin._id)).role).toBe("customer");
  });

  it("refuses to remove the last admin", async () => {
    const response = await patchRole(admin._id, { role: "customer" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Cannot remove the last admin");
    expect((await User.findById(admin._id)).role).toBe("admin");
  });
});

describe("POST /api/admin/users", () => {
  const validPayload = (overrides = {}) => ({
    name: "New User",
    email: "new-user@seed.com",
    password: "secret123",
    role: "customer",
    ...overrides,
  });

  it("requires authentication", async () => {
    const response = await createUserRequest(validPayload(), null);

    expect(response.status).toBe(401);
    expect(await User.findOne({ email: "new-user@seed.com" })).toBeNull();
  });

  it("forbids non-admins", async () => {
    const response = await createUserRequest(
      validPayload(),
      customerToken
    );

    expect(response.status).toBe(403);
    expect(await User.findOne({ email: "new-user@seed.com" })).toBeNull();
  });

  it("creates a customer with a hashed password and public fields only", async () => {
    const response = await createUserRequest(
      validPayload({
        name: "  New Customer  ",
        email: "  New-Customer@SEED.com  ",
      })
    );

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("User created successfully");
    expect(response.body.user).toMatchObject({
      name: "New Customer",
      email: "new-customer@seed.com",
      role: "customer",
    });
    expect(response.body.user).not.toHaveProperty("password");

    const stored = await User.findOne({ email: "new-customer@seed.com" });
    expect(stored).not.toBeNull();
    expect(stored.password).not.toBe("secret123");
    expect(bcrypt.compareSync("secret123", stored.password)).toBe(true);
    expect(JSON.stringify(response.body)).not.toContain("secret123");
  });

  it("creates an admin when requested", async () => {
    const response = await createUserRequest(
      validPayload({ email: "new-admin@seed.com", role: "admin" })
    );

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("admin");
    expect((await User.findOne({ email: "new-admin@seed.com" })).role).toBe(
      "admin"
    );
  });

  it("defaults the role to customer", async () => {
    const { role: _role, ...payload } = validPayload({
      email: "default-role@seed.com",
    });

    const response = await createUserRequest(payload);

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("customer");
  });

  it("returns 409 for an existing email, case-insensitively", async () => {
    const response = await createUserRequest(
      validPayload({ email: "CUSTOMER@ATOZ.COM" })
    );

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A user with this email already exists"
    );
    expect(await User.countDocuments({ email: "customer@atoz.com" })).toBe(1);
  });

  it.each([
    ["missing name", { name: undefined }],
    ["short name", { name: "Al" }],
    ["invalid email", { email: "not-an-email" }],
    ["short password", { password: "123" }],
    ["invalid role", { role: "editor" }],
  ])("rejects %s", async (_label, overrides) => {
    const response = await createUserRequest(
      validPayload({ email: "invalid@seed.com", ...overrides })
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(await User.findOne({ email: "invalid@seed.com" })).toBeNull();
  });
});

describe("DELETE /api/admin/users/:id", () => {
  it("requires authentication", async () => {
    const response = await deleteUserRequest(customer._id, null);

    expect(response.status).toBe(401);
    expect(await User.findById(customer._id)).not.toBeNull();
  });

  it("forbids non-admins", async () => {
    const target = await seedUser({ email: "delete-me@seed.com" });

    const response = await deleteUserRequest(target._id, customerToken);

    expect(response.status).toBe(403);
    expect(await User.findById(target._id)).not.toBeNull();
  });

  it("refuses to delete your own account", async () => {
    const response = await deleteUserRequest(admin._id);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "You cannot delete your own account"
    );
    expect(await User.findById(admin._id)).not.toBeNull();
  });

  it("returns 404 for a malformed or unknown user id", async () => {
    const malformed = await deleteUserRequest("not-an-id");
    const unknown = await deleteUserRequest(
      new mongoose.Types.ObjectId().toString()
    );

    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("User not found");
    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe("User not found");
  });

  it("deletes a customer and clears their cart", async () => {
    const target = await seedUser({
      name: "Delete Me",
      email: "delete-me@seed.com",
    });
    await Cart.create({
      user: target._id,
      products: [],
      totalPrice: 0,
    });

    const response = await deleteUserRequest(target._id);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("User deleted successfully");
    expect(response.body.user._id).toBe(target._id.toString());
    expect(response.body.user).not.toHaveProperty("password");
    expect(await User.findById(target._id)).toBeNull();
    expect(await Cart.countDocuments({ user: target._id })).toBe(0);
  });

  it("leaves other users' carts untouched", async () => {
    const target = await seedUser({ email: "target@seed.com" });
    const bystander = await seedUser({ email: "bystander@seed.com" });
    await Cart.create({ user: target._id, products: [], totalPrice: 0 });
    await Cart.create({ user: bystander._id, products: [], totalPrice: 0 });

    await deleteUserRequest(target._id);

    expect(await Cart.countDocuments({ user: target._id })).toBe(0);
    expect(await Cart.countDocuments({ user: bystander._id })).toBe(1);
  });

  it("deletes an admin when another admin remains", async () => {
    const secondAdmin = await seedUser({
      name: "Second Admin",
      email: "second-admin@seed.com",
      role: "admin",
    });

    const response = await deleteUserRequest(secondAdmin._id);

    expect(response.status).toBe(200);
    expect(await User.findById(secondAdmin._id)).toBeNull();
    expect((await User.findById(admin._id)).role).toBe("admin");
  });

  it("refuses to delete the last admin", async () => {
    const next = vi.fn();
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    // Simulate an admin caller distinct from the target: the last-admin guard
    // must still run even if self-deletion were allowed.
    await deleteUserController(
      {
        params: { id: String(admin._id) },
        user: { _id: new mongoose.Types.ObjectId() },
      },
      res,
      next
    );

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: "Cannot remove the last admin",
      })
    );
    expect(res.status).not.toHaveBeenCalled();
    expect(await User.findById(admin._id)).not.toBeNull();
  });
});
