import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-coupon-secret";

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
let Coupon;
let Order;
let Product;
let User;

let customer;
let customerToken;
let product;
let pricierProduct;

const shippingAddress = {
  fullName: "Coupon Buyer",
  phone: "01700000000",
  address: "1 Main Street",
  city: "Dhaka",
};

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const makeProduct = (overrides = {}) => ({
  name: "Coupon Shirt",
  description: "Used by coupon tests.",
  price: 1000,
  countInStock: 10,
  sku: `COUPON-${new mongoose.Types.ObjectId()}`,
  category: "Shirts",
  sizes: ["M"],
  colors: ["Red"],
  collections: "Summer",
  isPublished: true,
  images: [{ url: "https://example.com/coupon.jpg" }],
  user: customer._id,
  ...overrides,
});

const seedCart = (quantity = 1, item = product) =>
  Cart.create({
    user: customer._id,
    products: [
      {
        productId: item._id,
        name: item.name,
        price: item.price,
        size: "M",
        color: "Red",
        quantity,
      },
    ],
    totalPrice: 0,
  });

const validateCoupon = (body, token = customerToken) => {
  const agent = request(app).post("/api/coupons/validate").send(body);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const postOrder = (body = {}, token = customerToken) =>
  request(app)
    .post("/api/orders")
    .set("Authorization", `Bearer ${token}`)
    .send({ shippingAddress, ...body });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Cart } = await import("../src/models/cart.model.js"));
  ({ default: Coupon } = await import("../src/models/coupon.model.js"));
  ({ default: Order } = await import("../src/models/order.model.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  await Coupon.init();

  customer = await User.create({
    name: "Coupon Customer",
    email: "coupon-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);

  product = await Product.create(makeProduct());
  pricierProduct = await Product.create(
    makeProduct({ name: "Coupon Jacket", price: 1999, countInStock: 5 })
  );
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Cart.deleteMany({});
  await Order.deleteMany({});
  await Coupon.deleteMany({});
  await Product.updateOne({ _id: product._id }, { countInStock: 10 });
  await Product.updateOne({ _id: pricierProduct._id }, { countInStock: 5 });

  await Coupon.create([
    { code: "SAVE10", discountType: "percentage", value: 10 },
    { code: "FLAT250", discountType: "fixed", value: 250 },
    {
      code: "CAP20",
      discountType: "percentage",
      value: 20,
      maxDiscount: 150,
    },
    {
      code: "MIN2000",
      discountType: "fixed",
      value: 200,
      minOrderValue: 2000,
    },
    {
      code: "ROUND15",
      discountType: "percentage",
      value: 15,
    },
    { code: "BIG5000", discountType: "fixed", value: 5000 },
    // Stored lowercase to prove codes are matched case-insensitively.
    { code: "mixed25", discountType: "percentage", value: 25 },
    {
      code: "OLD10",
      discountType: "percentage",
      value: 10,
      expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
    {
      code: "OFF10",
      discountType: "percentage",
      value: 10,
      isActive: false,
    },
  ]);
});

describe("POST /api/coupons/validate", () => {
  it("requires authentication", async () => {
    const response = await validateCoupon({ code: "SAVE10" }, null);

    expect(response.status).toBe(401);
  });

  it("rejects an empty cart", async () => {
    const response = await validateCoupon({ code: "SAVE10" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Your cart is empty");
  });

  it("trims and upper-cases the code", async () => {
    await seedCart();

    const mixed = await validateCoupon({ code: "  MiXeD25  " });
    const upper = await validateCoupon({ code: "SAVE10" });

    expect(mixed.status).toBe(200);
    expect(mixed.body.coupon.code).toBe("MIXED25");
    expect(upper.body.coupon.code).toBe("SAVE10");
  });

  it("validates a missing code", async () => {
    await seedCart();

    const response = await validateCoupon({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.details).toEqual(
      expect.arrayContaining([
        { field: "code", message: "Coupon code is required" },
      ])
    );
  });

  it("rejects an unknown code", async () => {
    await seedCart();

    const response = await validateCoupon({ code: "NOPE" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid coupon code");
  });

  it("rejects an inactive code", async () => {
    await seedCart();

    const response = await validateCoupon({ code: "OFF10" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("This coupon is no longer active");
  });

  it("rejects an expired code", async () => {
    await seedCart();

    const response = await validateCoupon({ code: "OLD10" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("This coupon has expired");
  });

  it("rejects a cart below the minimum order value", async () => {
    await seedCart(1);

    const response = await validateCoupon({ code: "MIN2000" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "This coupon requires a minimum order of 2000"
    );
  });

  it("computes a percentage discount from the catalogue subtotal", async () => {
    await seedCart(2);

    const response = await validateCoupon({ code: "SAVE10" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      itemsPrice: 2000,
      discountAmount: 200,
      totalPrice: 1800,
    });
  });

  it("caps a percentage discount at maxDiscount", async () => {
    await seedCart(2);

    const response = await validateCoupon({ code: "CAP20" });

    expect(response.body).toMatchObject({
      itemsPrice: 2000,
      discountAmount: 150,
      totalPrice: 1850,
    });
  });

  it("applies a fixed discount", async () => {
    await seedCart();

    const response = await validateCoupon({ code: "FLAT250" });

    expect(response.body).toMatchObject({
      itemsPrice: 1000,
      discountAmount: 250,
      totalPrice: 750,
    });
  });

  it("never discounts more than the subtotal", async () => {
    await seedCart();

    const response = await validateCoupon({ code: "BIG5000" });

    expect(response.body).toMatchObject({
      itemsPrice: 1000,
      discountAmount: 1000,
      totalPrice: 0,
    });
  });

  it("rounds the discount to two decimals", async () => {
    await seedCart(1, pricierProduct);

    const response = await validateCoupon({ code: "ROUND15" });

    expect(response.body).toMatchObject({
      itemsPrice: 1999,
      discountAmount: 299.85,
      totalPrice: 1699.15,
    });
  });

  it("ignores client-supplied totals", async () => {
    await seedCart(2);

    const response = await validateCoupon({
      code: "SAVE10",
      itemsPrice: 1,
      discountAmount: 99999,
      totalPrice: 1,
    });

    expect(response.body).toMatchObject({
      itemsPrice: 2000,
      discountAmount: 200,
      totalPrice: 1800,
    });
  });
});

describe("order creation with a coupon", () => {
  it("stores the coupon discount and reduces the total", async () => {
    await seedCart(2);

    const response = await postOrder({ couponCode: "save10" });

    expect(response.status).toBe(201);
    expect(response.body.order).toMatchObject({
      couponCode: "SAVE10",
      itemsPrice: 2000,
      discountAmount: 200,
      totalPrice: 1800,
    });

    const saved = await Order.findById(response.body.order._id);
    expect(saved.totalPrice).toBe(1800);
    expect(saved.discountAmount).toBe(200);

    expect((await Cart.findOne({ user: customer._id })).products).toEqual([]);
    expect((await Product.findById(product._id)).countInStock).toBe(8);
  });

  it("ignores forged totals sent with the coupon", async () => {
    await seedCart(2);

    const response = await postOrder({
      couponCode: "SAVE10",
      itemsPrice: 1,
      discountAmount: 99999,
      totalPrice: 1,
    });

    expect(response.status).toBe(201);
    expect(response.body.order).toMatchObject({
      itemsPrice: 2000,
      discountAmount: 200,
      totalPrice: 1800,
    });
  });

  it("rejects an expired coupon without reserving stock", async () => {
    await seedCart(2);

    const response = await postOrder({ couponCode: "OLD10" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("This coupon has expired");
    expect(await Order.countDocuments()).toBe(0);
    expect((await Product.findById(product._id)).countInStock).toBe(10);
    expect((await Cart.findOne({ user: customer._id })).products).toHaveLength(
      1
    );
  });

  it("rejects an unknown coupon", async () => {
    await seedCart();

    const response = await postOrder({ couponCode: "NOPE" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid coupon code");
    expect(await Order.countDocuments()).toBe(0);
  });

  it("stores zero discount when no coupon is sent", async () => {
    await seedCart();

    const response = await postOrder();

    expect(response.status).toBe(201);
    expect(response.body.order).toMatchObject({
      itemsPrice: 1000,
      discountAmount: 0,
      totalPrice: 1000,
    });
    expect(response.body.order.couponCode).toBeUndefined();
  });
});

describe("coupon model", () => {
  it("rejects a percentage above 100", async () => {
    await expect(
      Coupon.create({ code: "TOOMUCH", discountType: "percentage", value: 150 })
    ).rejects.toThrow("Percentage coupons cannot exceed 100");
  });

  it("rejects a duplicate code", async () => {
    await expect(
      Coupon.create({ code: "SAVE10", discountType: "fixed", value: 100 })
    ).rejects.toThrow();
  });
});
