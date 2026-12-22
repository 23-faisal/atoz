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

process.env.JWT_SECRET = "test-admin-products-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let Product;
let User;
let adminToken;
let customerToken;
let ownerId;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const productPayload = (overrides = {}) => ({
  name: "Admin Product",
  description: "Used by admin product tests.",
  price: 1000,
  countInStock: 5,
  sku: `ADMIN-${new mongoose.Types.ObjectId()}`,
  category: "Shirts",
  sizes: ["M"],
  colors: ["Red"],
  collections: "Summer",
  images: [{ url: "https://example.com/admin.jpg" }],
  user: ownerId,
  isPublished: true,
  ...overrides,
});

const listProducts = (query = "", token = adminToken) => {
  const agent = request(app).get(`/api/admin/products${query}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  const admin = await User.create({
    name: "Product Admin",
    email: "product-admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = signToken(admin);

  const customer = await User.create({
    name: "Product Customer",
    email: "product-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);

  ownerId = admin._id;
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Product.deleteMany({});
  await Product.create([
    productPayload({
      name: "Admin Visible Shirt",
      sku: "ADMIN-SHIRT-1",
      price: 1500,
      category: "Shirts",
      collections: "Summer",
    }),
    productPayload({
      name: "Admin Draft Jacket",
      sku: "ADMIN-DRAFT-1",
      price: 5000,
      category: "Outerwear",
      collections: "Winter",
      isPublished: false,
    }),
    productPayload({
      name: "Admin Visible Cap",
      sku: "ADMIN-CAP-1",
      price: 500,
      category: "Accessories",
      collections: "Summer",
    }),
  ]);
});

describe("GET /api/admin/products", () => {
  it("requires authentication", async () => {
    const response = await listProducts("", null);

    expect(response.status).toBe(401);
  });

  it("forbids non-admins", async () => {
    const response = await listProducts("", customerToken);

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
  });

  it("lists published products and drafts", async () => {
    const response = await listProducts();

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(3);
    expect(response.body.products.map((product) => product.sku)).toEqual(
      expect.arrayContaining(["ADMIN-SHIRT-1", "ADMIN-DRAFT-1", "ADMIN-CAP-1"])
    );
  });

  it("filters drafts only", async () => {
    const response = await listProducts("?isPublished=false");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.products[0].sku).toBe("ADMIN-DRAFT-1");
  });

  it("filters published products only", async () => {
    const response = await listProducts("?isPublished=true");

    expect(response.body.total).toBe(2);
    expect(
      response.body.products.every((product) => product.isPublished)
    ).toBe(true);
  });

  it("searches names and SKUs", async () => {
    const byName = await listProducts("?search=draft");
    const bySku = await listProducts("?search=ADMIN-CAP");

    expect(byName.body.total).toBe(1);
    expect(byName.body.products[0].sku).toBe("ADMIN-DRAFT-1");
    expect(bySku.body.total).toBe(1);
    expect(bySku.body.products[0].sku).toBe("ADMIN-CAP-1");
  });

  it("treats regex metacharacters in search literally", async () => {
    const response = await listProducts("?search=%28.%2A%29");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
  });

  it("filters by category and collection", async () => {
    const byCategory = await listProducts("?category=Outerwear");
    const byCollection = await listProducts("?collections=Summer");

    expect(byCategory.body.total).toBe(1);
    expect(byCategory.body.products[0].sku).toBe("ADMIN-DRAFT-1");
    expect(byCollection.body.total).toBe(2);
  });

  it("paginates the list", async () => {
    const response = await listProducts("?page=1&pageSize=2");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(3);
    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(2);
    expect(response.body.totalPages).toBe(2);
    expect(response.body.products).toHaveLength(2);
  });

  it("sorts by price when requested", async () => {
    const response = await listProducts("?sortBy=priceAsc");

    expect(response.status).toBe(200);
    expect(response.body.products[0].price).toBe(500);
    expect(response.body.products[2].price).toBe(5000);
  });

  it("rejects an invalid publish filter", async () => {
    const response = await listProducts("?isPublished=maybe");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects invalid pagination", async () => {
    const response = await listProducts("?pageSize=abc");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });
});

describe("GET /api/admin/products/:id", () => {
  const getProduct = (id, token = adminToken) => {
    const agent = request(app).get(`/api/admin/products/${id}`);
    return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
  };

  it("requires authentication", async () => {
    const product = await Product.findOne({ sku: "ADMIN-SHIRT-1" });

    const response = await getProduct(product._id, null);

    expect(response.status).toBe(401);
  });

  it("forbids non-admins", async () => {
    const product = await Product.findOne({ sku: "ADMIN-SHIRT-1" });

    const response = await getProduct(product._id, customerToken);

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
  });

  it("returns a draft so it can be edited", async () => {
    const product = await Product.findOne({ sku: "ADMIN-DRAFT-1" });

    const response = await getProduct(product._id);

    expect(response.status).toBe(200);
    expect(response.body.product.sku).toBe("ADMIN-DRAFT-1");
    expect(response.body.product.isPublished).toBe(false);
  });

  it("returns 404 for an unknown or invalid id", async () => {
    const unknown = await getProduct(new mongoose.Types.ObjectId());
    const invalid = await getProduct("not-an-id");

    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe("Product not found");
    expect(invalid.status).toBe(404);
    expect(invalid.body.message).toBe("Product not found");
  });
});

describe("PATCH /api/admin/products/:id/status", () => {
  const updateStatus = (id, body, token = adminToken) => {
    const agent = request(app).patch(`/api/admin/products/${id}/status`);
    return (token ? agent.set("Authorization", `Bearer ${token}`) : agent).send(
      body
    );
  };

  it("requires authentication", async () => {
    const product = await Product.findOne({ sku: "ADMIN-DRAFT-1" });

    const response = await updateStatus(
      product._id,
      { isPublished: true },
      null
    );

    expect(response.status).toBe(401);
  });

  it("forbids non-admins", async () => {
    const product = await Product.findOne({ sku: "ADMIN-DRAFT-1" });

    const response = await updateStatus(
      product._id,
      { isPublished: true },
      customerToken
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
  });

  it("publishes a draft", async () => {
    const product = await Product.findOne({ sku: "ADMIN-DRAFT-1" });

    const response = await updateStatus(product._id, { isPublished: true });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Product published successfully");
    expect(response.body.product.isPublished).toBe(true);

    const updated = await Product.findById(product._id);
    expect(updated.isPublished).toBe(true);
  });

  it("moves a published product back to draft", async () => {
    const product = await Product.findOne({ sku: "ADMIN-SHIRT-1" });

    const response = await updateStatus(product._id, { isPublished: false });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Product moved to draft");
    expect(response.body.product.isPublished).toBe(false);

    const updated = await Product.findById(product._id);
    expect(updated.isPublished).toBe(false);
  });

  it("rejects a non-boolean status", async () => {
    const product = await Product.findOne({ sku: "ADMIN-DRAFT-1" });

    const response = await updateStatus(product._id, { isPublished: "yes" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("returns 404 for an unknown or invalid id", async () => {
    const unknown = await updateStatus(new mongoose.Types.ObjectId(), {
      isPublished: true,
    });
    const invalid = await updateStatus("not-an-id", { isPublished: true });

    expect(unknown.status).toBe(404);
    expect(unknown.body.message).toBe("Product not found");
    expect(invalid.status).toBe(404);
    expect(invalid.body.message).toBe("Product not found");
  });
});
