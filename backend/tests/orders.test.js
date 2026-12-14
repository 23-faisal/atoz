import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-jwt-secret";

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
let Order;
let Product;
let User;
let customer;
let customerToken;
let product;
let discountedProduct;

const ownerId = new mongoose.Types.ObjectId();

const shippingAddress = {
  fullName: "Order Buyer",
  phone: "01700000000",
  address: "1 Main Street",
  city: "Dhaka",
};

const orderBody = (overrides = {}) => ({
  shippingAddress,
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
  ({ default: Order } = await import("../src/models/order.model.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  customer = await User.create({
    name: "Order Customer",
    email: "order-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = jwt.sign(
    { _id: customer._id, role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  product = await Product.create({
    name: "Order Shirt",
    description: "Used by order route tests.",
    price: 1000,
    countInStock: 10,
    sku: "ORDER-ROUTE-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M", "L"],
    colors: ["Red", "Blue"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    images: [{ url: "https://example.com/order-shirt.jpg", altText: "shirt" }],
    user: ownerId,
  });

  discountedProduct = await Product.create({
    name: "Order Discounted Shirt",
    description: "Discounted product for order tests.",
    price: 1000,
    discountPrice: 900,
    countInStock: 5,
    sku: "ORDER-DISCOUNT-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    images: [{ url: "https://example.com/discount-shirt.jpg" }],
    user: ownerId,
  });
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Cart.deleteMany({});
  await Order.deleteMany({});
});

const postOrder = (body, token = customerToken) =>
  request(app)
    .post("/api/orders")
    .set("Authorization", `Bearer ${token}`)
    .send(body);

const seedCart = (products) =>
  Cart.create({ user: customer._id, products, totalPrice: 0 });

const line = (overrides = {}) => ({
  productId: product._id,
  name: "Old name",
  image: "https://example.com/old.jpg",
  price: 1,
  size: "M",
  color: "Red",
  quantity: 1,
  ...overrides,
});

describe("POST /api/orders", () => {
  it("requires authentication", async () => {
    const response = await request(app).post("/api/orders").send(orderBody());

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("rejects an empty cart", async () => {
    const response = await postOrder(orderBody());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Your cart is empty");
    expect(await Order.countDocuments()).toBe(0);
  });

  it("creates an order with server-side prices and clears the cart", async () => {
    await seedCart([line({ quantity: 2 })]);

    const response = await postOrder(
      orderBody({
        // Prices and item snapshots from the client must be ignored.
        items: [{ productId: product._id, price: 1, quantity: 99 }],
        itemsPrice: 1,
        totalPrice: 1,
      })
    );

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.order.items).toHaveLength(1);
    expect(response.body.order.items[0]).toMatchObject({
      productId: product._id.toString(),
      name: "Order Shirt",
      image: "https://example.com/order-shirt.jpg",
      price: 1000,
      size: "M",
      color: "Red",
      quantity: 2,
    });
    expect(response.body.order).toMatchObject({
      status: "pending",
      itemsPrice: 2000,
      shippingPrice: 0,
      taxPrice: 0,
      totalPrice: 2000,
    });
    expect(response.body.order.payment).toMatchObject({
      method: "cod",
      status: "pending",
    });
    expect(response.body.order.shippingAddress).toMatchObject({
      ...shippingAddress,
      country: "Bangladesh",
    });
    expect(response.body.order.user).toBe(customer._id.toString());

    expect(await Order.countDocuments()).toBe(1);

    const cart = await Cart.findOne({ user: customer._id });
    expect(cart.products).toEqual([]);
    expect(cart.totalPrice).toBe(0);
  });

  it("uses the current discount price", async () => {
    await seedCart([
      line({
        productId: discountedProduct._id,
        quantity: 2,
      }),
    ]);

    const response = await postOrder(orderBody());

    expect(response.status).toBe(201);
    expect(response.body.order.items[0].price).toBe(900);
    expect(response.body.order.totalPrice).toBe(1800);
  });

  it("rejects a quantity above available stock", async () => {
    await seedCart([line({ quantity: 11 })]);

    const response = await postOrder(orderBody());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Only 10 item(s) of Order Shirt are available"
    );
    expect(await Order.countDocuments()).toBe(0);

    const cart = await Cart.findOne({ user: customer._id });
    expect(cart.products).toHaveLength(1);
    expect(cart.products[0].quantity).toBe(11);
  });

  it("rejects a cart line whose product no longer exists", async () => {
    await seedCart([
      line({ productId: new mongoose.Types.ObjectId() }),
    ]);

    const response = await postOrder(orderBody());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A product in your cart is no longer available"
    );
    expect(await Order.countDocuments()).toBe(0);
  });

  it("validates the shipping address", async () => {
    await seedCart([line()]);

    const response = await postOrder({
      shippingAddress: { ...shippingAddress, city: "" },
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(await Order.countDocuments()).toBe(0);
  });

  it("accepts an SSLCommerz payment intent", async () => {
    await seedCart([line()]);

    const response = await postOrder(
      orderBody({ payment: { method: "sslcommerz" } })
    );

    expect(response.status).toBe(201);
    expect(response.body.order.payment.method).toBe("sslcommerz");
    expect(response.body.order.payment.status).toBe("pending");
  });

  it("rejects an unsupported payment method", async () => {
    await seedCart([line()]);

    const response = await postOrder(
      orderBody({ payment: { method: "paypal" } })
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(await Order.countDocuments()).toBe(0);
  });
});
