import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-admin-metrics-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let Order;
let Product;
let User;
let admin;
let adminToken;
let customer;
let customerToken;
let product;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const shippingAddress = {
  fullName: "Metrics Buyer",
  phone: "01700000000",
  address: "1 Metrics Street",
  city: "Dhaka",
};

const seedOrder = async ({
  totalPrice,
  status = "pending",
  user = customer,
  createdAt,
}) => {
  const order = await Order.create({
    user: user._id,
    items: [
      {
        productId: product._id,
        name: product.name,
        price: totalPrice,
        quantity: 1,
      },
    ],
    shippingAddress,
    totalPrice,
    status,
  });

  await Order.updateOne({ _id: order._id }, { $set: { createdAt } });

  return order;
};

const getMetrics = (token = adminToken) => {
  const agent = request(app).get("/api/admin/metrics");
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
  ({ default: Order } = await import("../src/models/order.model.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  admin = await User.create({
    name: "Metrics Admin",
    email: "metrics-admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = signToken(admin);

  customer = await User.create({
    name: "Metrics Customer",
    email: "metrics-customer@atoz.com",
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
  await Order.deleteMany({});
  await Product.deleteMany({});

  product = await Product.create({
    name: "Metrics Shirt",
    description: "Used by admin metrics tests.",
    price: 500,
    countInStock: 10,
    sku: `METRICS-${new mongoose.Types.ObjectId()}`,
    category: "Shirts",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    images: [{ url: "https://example.com/metrics.jpg" }],
    isPublished: true,
    user: admin._id,
  });

  await Promise.all([
    seedOrder({
      totalPrice: 1000,
      createdAt: new Date("2026-01-01T10:00:00.000Z"),
    }),
    seedOrder({
      totalPrice: 500,
      status: "processing",
      createdAt: new Date("2026-01-02T10:00:00.000Z"),
    }),
    seedOrder({
      totalPrice: 750,
      status: "cancelled",
      createdAt: new Date("2026-01-03T10:00:00.000Z"),
    }),
    seedOrder({
      totalPrice: 250,
      status: "delivered",
      createdAt: new Date("2026-01-04T10:00:00.000Z"),
    }),
    seedOrder({
      totalPrice: 125,
      status: "shipped",
      createdAt: new Date("2026-01-05T10:00:00.000Z"),
    }),
    seedOrder({
      totalPrice: 375,
      status: "pending",
      createdAt: new Date("2026-01-06T10:00:00.000Z"),
    }),
  ]);
});

describe("GET /api/admin/metrics", () => {
  it("requires authentication", async () => {
    const response = await getMetrics(null);

    expect(response.status).toBe(401);
  });

  it("forbids non-admins", async () => {
    const response = await getMetrics(customerToken);

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
  });

  it("returns revenue, counts, and recent orders from the database", async () => {
    const response = await getMetrics();

    expect(response.status).toBe(200);
    expect(response.body.metrics).toMatchObject({
      // 1000 + 500 + 250 + 125 + 375; the cancelled 750 is excluded.
      revenue: 2250,
      orderCount: 6,
      productCount: 1,
      userCount: 2,
    });
    expect(response.body.metrics.recentOrders).toHaveLength(5);
    expect(response.body.metrics.recentOrders[0]).toMatchObject({
      totalPrice: 375,
      status: "pending",
      user: {
        name: "Metrics Customer",
        email: "metrics-customer@atoz.com",
      },
    });
    expect(response.body.metrics.recentOrders[0].user).not.toHaveProperty(
      "password"
    );
  });

  it("counts draft products for administrators", async () => {
    await Product.create({
      name: "Metrics Draft",
      description: "Not published yet.",
      price: 900,
      countInStock: 2,
      sku: `METRICS-DRAFT-${new mongoose.Types.ObjectId()}`,
      category: "Shirts",
      sizes: ["M"],
      colors: ["Blue"],
      collections: "Summer",
      images: [{ url: "https://example.com/draft.jpg" }],
      isPublished: false,
      user: admin._id,
    });

    const response = await getMetrics();

    expect(response.body.metrics.productCount).toBe(2);
  });

  it("returns zero totals for an empty store", async () => {
    await Order.deleteMany({});
    await Product.deleteMany({});

    const response = await getMetrics();

    expect(response.status).toBe(200);
    expect(response.body.metrics).toEqual({
      revenue: 0,
      orderCount: 0,
      productCount: 0,
      userCount: 2,
      recentOrders: [],
    });
  });
});
