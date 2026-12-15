import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-wishlist-secret";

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
let Wishlist;

let customer;
let otherCustomer;
let customerToken;
let otherCustomerToken;
let product;
let secondProduct;
let draftProduct;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const makeProduct = (overrides = {}) => ({
  name: "Wishlist Shirt",
  description: "Used by wishlist route tests.",
  price: 750,
  countInStock: 5,
  sku: `WISHLIST-${new mongoose.Types.ObjectId()}`,
  category: "Shirts",
  sizes: ["M"],
  colors: ["Blue"],
  collections: "Summer",
  images: [{ url: "https://example.com/wishlist.jpg" }],
  isPublished: true,
  user: customer._id,
  ...overrides,
});

const getWishlist = (token = customerToken) => {
  const agent = request(app).get("/api/wishlist");
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const addItem = (body, token = customerToken) => {
  const agent = request(app).post("/api/wishlist").send(body);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const removeItem = (productId, token = customerToken) => {
  const agent = request(app).delete(`/api/wishlist/${productId}`);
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
  ({ default: Wishlist } = await import("../src/models/wishlist.model.js"));

  await Wishlist.init();

  customer = await User.create({
    name: "Wishlist Customer",
    email: "wishlist-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);

  otherCustomer = await User.create({
    name: "Other Wishlist Customer",
    email: "other-wishlist@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  otherCustomerToken = signToken(otherCustomer);

  product = await Product.create(makeProduct());
  secondProduct = await Product.create(
    makeProduct({ name: "Wishlist Cap", price: 300 })
  );
  draftProduct = await Product.create(
    makeProduct({ name: "Wishlist Draft", isPublished: false })
  );
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Wishlist.deleteMany({});
  await Product.updateOne({ _id: product._id }, { $set: { isPublished: true } });
  await Product.updateOne(
    { _id: secondProduct._id },
    { $set: { isPublished: true } }
  );
  await Product.updateOne(
    { _id: draftProduct._id },
    { $set: { isPublished: false } }
  );
});

describe("wishlist authentication", () => {
  it("protects every wishlist endpoint", async () => {
    const list = await getWishlist(null);
    const add = await addItem({ productId: product._id.toString() }, null);
    const remove = await removeItem(product._id, null);

    expect(list.status).toBe(401);
    expect(add.status).toBe(401);
    expect(remove.status).toBe(401);
  });
});

describe("GET /api/wishlist", () => {
  it("returns an empty list for a new customer", async () => {
    const response = await getWishlist();

    expect(response.status).toBe(200);
    expect(response.body.products).toEqual([]);
  });

  it("only returns the signed-in customer's products", async () => {
    await addItem({ productId: product._id.toString() });
    await addItem({ productId: secondProduct._id.toString() }, otherCustomerToken);

    const mine = await getWishlist();
    const theirs = await getWishlist(otherCustomerToken);

    expect(mine.body.products.map((item) => item.name)).toEqual([
      "Wishlist Shirt",
    ]);
    expect(theirs.body.products.map((item) => item.name)).toEqual([
      "Wishlist Cap",
    ]);
  });

  it("hides products that were unpublished after being saved", async () => {
    await addItem({ productId: product._id.toString() });
    await Product.updateOne(
      { _id: product._id },
      { $set: { isPublished: false } }
    );

    const response = await getWishlist();

    expect(response.body.products).toEqual([]);
  });
});

describe("POST /api/wishlist", () => {
  it("validates the product id", async () => {
    const missing = await addItem({});
    const malformed = await addItem({ productId: "not-an-id" });

    expect(missing.status).toBe(400);
    expect(missing.body.details).toEqual(
      expect.arrayContaining([
        { field: "productId", message: "Product id is required" },
      ])
    );
    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("Product not found");
  });

  it("rejects unpublished products", async () => {
    const response = await addItem({ productId: draftProduct._id.toString() });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("saves a product and returns a catalogue-safe summary", async () => {
    const response = await addItem({ productId: product._id.toString() });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Added to wishlist");
    expect(response.body.products).toHaveLength(1);
    expect(response.body.products[0]).toMatchObject({
      name: "Wishlist Shirt",
      price: 750,
      countInStock: 5,
    });
    expect(response.body.products[0]).not.toHaveProperty("description");
    expect(response.body.products[0]).not.toHaveProperty("user");
  });

  it("does not duplicate an existing entry", async () => {
    await addItem({ productId: product._id.toString() });
    const response = await addItem({ productId: product._id.toString() });

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(1);
    expect(await Wishlist.countDocuments({ user: customer._id })).toBe(1);
  });

  it("adds multiple distinct products", async () => {
    await addItem({ productId: product._id.toString() });
    const response = await addItem({
      productId: secondProduct._id.toString(),
    });

    expect(response.body.products).toHaveLength(2);
    expect(response.body.products.map((item) => item.name).sort()).toEqual([
      "Wishlist Cap",
      "Wishlist Shirt",
    ]);
  });
});

describe("DELETE /api/wishlist/:productId", () => {
  it("removes the saved product and returns the remaining list", async () => {
    await addItem({ productId: product._id.toString() });
    await addItem({ productId: secondProduct._id.toString() });

    const response = await removeItem(product._id);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Removed from wishlist");
    expect(response.body.products.map((item) => item.name)).toEqual([
      "Wishlist Cap",
    ]);
  });

  it("is idempotent when the product is not saved", async () => {
    const response = await removeItem(product._id);

    expect(response.status).toBe(200);
    expect(response.body.products).toEqual([]);
  });

  it("does not remove another customer's entry", async () => {
    await addItem({ productId: product._id.toString() }, otherCustomerToken);

    const response = await removeItem(product._id);

    expect(response.status).toBe(200);
    expect(response.body.products).toEqual([]);
    expect(await getWishlist(otherCustomerToken)).toMatchObject({
      body: { products: [expect.objectContaining({ name: "Wishlist Shirt" })] },
    });
  });

  it("returns 404 for a malformed product id", async () => {
    const response = await removeItem("not-an-id");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });
});
