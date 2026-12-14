import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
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
let Cart;
let Product;
let User;
let customer;
let customerToken;
let product;

const ownerId = new mongoose.Types.ObjectId();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Cart } = await import("../src/models/cart.model.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  customer = await User.create({
    name: "Cart Customer",
    email: "cart-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = jwt.sign(
    { _id: customer._id, role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  product = await Product.create({
    name: "Cart Route Shirt",
    description: "Used by cart route tests.",
    price: 1000,
    countInStock: 10,
    sku: "CART-ROUTE-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    images: [{ url: "https://example.com/shirt.jpg", altText: "shirt" }],
    user: ownerId,
  });
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Cart.deleteMany({});
});

const getCart = (headers = {}) => request(app).get("/api/cart").set(headers);

describe("GET /api/cart", () => {
  it("creates an empty cart for a guest", async () => {
    const response = await getCart({ "x-guest-id": "guest-1" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.cart.products).toEqual([]);
    expect(response.body.cart.totalPrice).toBe(0);
    expect(await Cart.countDocuments({ guestId: "guest-1" })).toBe(1);
  });

  it("returns the same cart on repeat visits", async () => {
    const first = await getCart({ "x-guest-id": "guest-1" });
    const second = await getCart({ "x-guest-id": "guest-1" });

    expect(second.body.cart._id).toBe(first.body.cart._id);
    expect(await Cart.countDocuments()).toBe(1);
  });

  it("returns the authenticated user's cart", async () => {
    const response = await getCart({
      Authorization: `Bearer ${customerToken}`,
    });

    expect(response.status).toBe(200);
    expect(response.body.cart.user).toBe(customer._id.toString());
  });

  it("recalculates prices and totals from the catalogue", async () => {
    await Cart.create({
      user: customer._id,
      products: [
        {
          productId: product._id,
          name: "Old name",
          image: "https://example.com/old.jpg",
          price: 1,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
      totalPrice: 2,
    });

    const response = await getCart({
      Authorization: `Bearer ${customerToken}`,
    });

    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].name).toBe("Cart Route Shirt");
    expect(response.body.cart.products[0].price).toBe(1000);
    expect(response.body.cart.totalPrice).toBe(2000);

    const stored = await Cart.findOne({ user: customer._id });
    expect(stored.totalPrice).toBe(2000);
  });

  it("rejects a request with no cart owner", async () => {
    const response = await getCart();

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A user or guest id is required to identify a cart"
    );
  });

  it("rejects an invalid token instead of silently using the guest cart", async () => {
    const response = await getCart({
      Authorization: "Bearer not-a-real-token",
      "x-guest-id": "guest-1",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });
});
