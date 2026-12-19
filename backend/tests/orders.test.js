import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

import { reserveStock } from "../src/services/order.service.js";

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
let otherCustomer;
let otherToken;
let admin;
let adminToken;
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

  otherCustomer = await User.create({
    name: "Other Order Customer",
    email: "other-order-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  otherToken = jwt.sign(
    { _id: otherCustomer._id, role: otherCustomer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  admin = await User.create({
    name: "Order Admin",
    email: "order-admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = jwt.sign(
    { _id: admin._id, role: admin.role },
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
  // Stock is mutated by reservations, so restore the fixtures each time.
  await Product.updateOne({ _id: product._id }, { countInStock: 10 });
  await Product.updateOne(
    { _id: discountedProduct._id },
    { countInStock: 5 }
  );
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

  it("refuses checkout while a cart claim is active", async () => {
    await seedCart([line({ quantity: 2 })]);
    await Cart.updateOne(
      { user: customer._id },
      {
        $set: {
          checkoutLockToken: "active-claim",
          checkoutLockExpiresAt: new Date(Date.now() + 60_000),
        },
      }
    );

    const response = await postOrder(orderBody());

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Checkout is already in progress");
    expect(await Order.countDocuments()).toBe(0);
    expect((await Product.findById(product._id)).countInStock).toBe(10);

    const cart = await Cart.findOne({ user: customer._id }).select(
      "+checkoutLockToken"
    );
    expect(cart.checkoutLockToken).toBe("active-claim");
    expect(cart.products).toHaveLength(1);
  });

  it("reclaims an expired cart claim and clears the cart", async () => {
    await seedCart([line({ quantity: 2 })]);
    await Cart.updateOne(
      { user: customer._id },
      {
        $set: {
          checkoutLockToken: "expired-claim",
          checkoutLockExpiresAt: new Date(Date.now() - 60_000),
        },
      }
    );

    const response = await postOrder(orderBody());

    expect(response.status).toBe(201);
    expect((await Product.findById(product._id)).countInStock).toBe(8);

    const cart = await Cart.findOne({ user: customer._id }).select(
      "+checkoutLockToken +checkoutLockExpiresAt"
    );
    expect(cart.products).toEqual([]);
    expect(cart.checkoutLockToken).toBeUndefined();
    expect(cart.checkoutLockExpiresAt).toBeUndefined();
  });

  it("allows only one of two concurrent checkouts for the same cart", async () => {
    await seedCart([line({ quantity: 2 })]);

    const [first, second] = await Promise.all([
      postOrder(orderBody()),
      postOrder(orderBody()),
    ]);
    const statuses = [first.status, second.status].sort((a, b) => a - b);

    expect(statuses[0]).toBe(201);
    expect([400, 409]).toContain(statuses[1]);
    expect(await Order.countDocuments()).toBe(1);
    expect((await Product.findById(product._id)).countInStock).toBe(8);

    const cart = await Cart.findOne({ user: customer._id });
    expect(cart.products).toEqual([]);
    expect(cart.totalPrice).toBe(0);
  });

  it("releases the claim and stock when order creation fails", async () => {
    await seedCart([line({ quantity: 2 })]);
    const createSpy = vi
      .spyOn(Order, "create")
      .mockRejectedValueOnce(new Error("write failed"));

    try {
      const failed = await postOrder(orderBody());

      expect(failed.status).toBe(500);
      expect(await Order.countDocuments()).toBe(0);
      expect((await Product.findById(product._id)).countInStock).toBe(10);
    } finally {
      createSpy.mockRestore();
    }

    const claimed = await Cart.findOne({ user: customer._id }).select(
      "+checkoutLockToken"
    );
    expect(claimed.checkoutLockToken).toBeUndefined();
    expect(claimed.products).toHaveLength(1);

    const retry = await postOrder(orderBody());

    expect(retry.status).toBe(201);
    expect((await Product.findById(product._id)).countInStock).toBe(8);
  });
});

const createOrderFor = (userId, overrides = {}) =>
  Order.create({
    user: userId,
    items: [
      {
        productId: product._id,
        name: "Order Shirt",
        image: "https://example.com/order-shirt.jpg",
        price: 1000,
        size: "M",
        color: "Red",
        quantity: 1,
      },
    ],
    shippingAddress,
    itemsPrice: 1000,
    shippingPrice: 0,
    taxPrice: 0,
    totalPrice: 1000,
    ...overrides,
  });

const getMyOrders = (token = customerToken) =>
  request(app)
    .get("/api/orders")
    .set("Authorization", `Bearer ${token}`);

const getOrder = (orderId, token = customerToken) =>
  request(app)
    .get(`/api/orders/${orderId}`)
    .set("Authorization", `Bearer ${token}`);

describe("GET /api/orders", () => {
  it("requires authentication", async () => {
    const response = await request(app).get("/api/orders");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("returns an empty list for a customer with no orders", async () => {
    const response = await getMyOrders();

    expect(response.status).toBe(200);
    expect(response.body.orders).toEqual([]);
    expect(response.body).not.toHaveProperty("count");
  });

  it("returns only the customer's orders, newest first", async () => {
    const first = await createOrderFor(customer._id, { totalPrice: 1000 });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await createOrderFor(customer._id, { totalPrice: 2000 });
    const other = await createOrderFor(otherCustomer._id);

    const response = await getMyOrders();

    expect(response.status).toBe(200);
    expect(response.body).not.toHaveProperty("count");
    expect(response.body.orders).toHaveLength(2);
    expect(response.body.orders.map((order) => order._id)).toEqual([
      second._id.toString(),
      first._id.toString(),
    ]);
    expect(
      response.body.orders.some((order) => order._id === other._id.toString())
    ).toBe(false);

    const otherResponse = await getMyOrders(otherToken);
    expect(otherResponse.body.orders.map((order) => order._id)).toEqual([
      other._id.toString(),
    ]);
  });
});

describe("GET /api/orders/:id", () => {
  it("returns one of the customer's orders", async () => {
    const order = await createOrderFor(customer._id);

    const response = await getOrder(order._id);

    expect(response.status).toBe(200);
    expect(response.body.order._id).toBe(order._id.toString());
    expect(response.body.order.items).toHaveLength(1);
  });

  it("does not expose another customer's order", async () => {
    const other = await createOrderFor(otherCustomer._id);

    const response = await getOrder(other._id);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("returns 404 for an unknown order", async () => {
    const response = await getOrder(new mongoose.Types.ObjectId().toString());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("returns 404 for a malformed order id", async () => {
    const response = await getOrder("not-an-id");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("requires authentication", async () => {
    const order = await createOrderFor(customer._id);

    const response = await request(app).get(`/api/orders/${order._id}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });
});

const getAllOrders = (token = adminToken) =>
  request(app)
    .get("/api/orders/admin/all")
    .set("Authorization", `Bearer ${token}`);

const updateStatus = (orderId, status, token = adminToken) =>
  request(app)
    .patch(`/api/orders/${orderId}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status });

describe("GET /api/orders/admin/all", () => {
  it("requires authentication", async () => {
    const response = await request(app).get("/api/orders/admin/all");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("forbids customers", async () => {
    const response = await getAllOrders(customerToken);

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
  });

  it("lists every order with the customer's details, newest first", async () => {
    const first = await createOrderFor(customer._id, { totalPrice: 1000 });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await createOrderFor(otherCustomer._id, {
      totalPrice: 2000,
    });

    const response = await getAllOrders();

    expect(response.status).toBe(200);
    expect(response.body).not.toHaveProperty("count");
    expect(response.body.orders).toHaveLength(2);
    expect(response.body.orders.map((order) => order._id)).toEqual([
      second._id.toString(),
      first._id.toString(),
    ]);
    expect(response.body.orders[0].user).toMatchObject({
      name: "Other Order Customer",
      email: "other-order-customer@atoz.com",
    });
    expect(response.body.orders[0].user.password).toBeUndefined();
  });
});

describe("PATCH /api/orders/:id/status", () => {
  it("requires authentication", async () => {
    const order = await createOrderFor(customer._id);

    const response = await request(app)
      .patch(`/api/orders/${order._id}/status`)
      .send({ status: "processing" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("forbids customers", async () => {
    const order = await createOrderFor(customer._id);

    const response = await updateStatus(
      order._id,
      "processing",
      customerToken
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/Forbidden/);
    expect((await Order.findById(order._id)).status).toBe("pending");
  });

  it("moves an order through its allowed transitions", async () => {
    const order = await createOrderFor(customer._id);

    const processing = await updateStatus(order._id, "processing");
    expect(processing.status).toBe(200);
    expect(processing.body.order.status).toBe("processing");

    const shipped = await updateStatus(order._id, "shipped");
    expect(shipped.status).toBe(200);
    expect(shipped.body.order.status).toBe("shipped");

    const delivered = await updateStatus(order._id, "delivered");
    expect(delivered.status).toBe(200);
    expect(delivered.body.order.status).toBe("delivered");
  });

  it("allows cancelling a pending order", async () => {
    const order = await createOrderFor(customer._id);

    const response = await updateStatus(order._id, "cancelled");

    expect(response.status).toBe(200);
    expect(response.body.order.status).toBe("cancelled");
  });

  it("rejects a skipped transition", async () => {
    const order = await createOrderFor(customer._id);

    const response = await updateStatus(order._id, "delivered");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Cannot change order status from pending to delivered"
    );
    expect((await Order.findById(order._id)).status).toBe("pending");
  });

  it("rejects changing a delivered order", async () => {
    const order = await createOrderFor(customer._id, { status: "delivered" });

    const response = await updateStatus(order._id, "processing");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Cannot change order status from delivered to processing"
    );
  });

  it("treats setting the same status as a no-op", async () => {
    const order = await createOrderFor(customer._id, { status: "processing" });

    const response = await updateStatus(order._id, "processing");

    expect(response.status).toBe(200);
    expect(response.body.order.status).toBe("processing");
  });

  it("rejects an unknown status", async () => {
    const order = await createOrderFor(customer._id);

    const response = await updateStatus(order._id, "refunded");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("returns 404 for an unknown order", async () => {
    const response = await updateStatus(
      new mongoose.Types.ObjectId().toString(),
      "processing"
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("returns 404 for a malformed order id", async () => {
    const response = await updateStatus("not-an-id", "processing");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });
});

describe("order stock reservation", () => {
  it("decrements stock when an order is created", async () => {
    await seedCart([line({ quantity: 2 })]);

    const response = await postOrder(orderBody());

    expect(response.status).toBe(201);
    expect(response.body.order.stockReserved).toBe(true);
    expect(response.body.order.stockRestored).toBe(false);
    expect((await Product.findById(product._id)).countInStock).toBe(8);
  });

  it("restores stock exactly once when an order is cancelled", async () => {
    await seedCart([line({ quantity: 3 })]);
    const created = await postOrder(orderBody());

    expect((await Product.findById(product._id)).countInStock).toBe(7);

    const cancelled = await updateStatus(created.body.order._id, "cancelled");

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order.stockRestored).toBe(true);
    expect((await Product.findById(product._id)).countInStock).toBe(10);

    const again = await updateStatus(created.body.order._id, "cancelled");

    expect(again.status).toBe(200);
    expect((await Product.findById(product._id)).countInStock).toBe(10);
  });

  it("restores stock exactly once when admin cancellations race", async () => {
    await seedCart([line({ quantity: 3 })]);
    const created = await postOrder(orderBody());

    expect((await Product.findById(product._id)).countInStock).toBe(7);

    const [first, second] = await Promise.all([
      updateStatus(created.body.order._id, "cancelled"),
      updateStatus(created.body.order._id, "cancelled"),
    ]);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect((await Product.findById(product._id)).countInStock).toBe(10);

    const stored = await Order.findById(created.body.order._id);
    expect(stored.status).toBe("cancelled");
    expect(stored.stockRestored).toBe(true);
  });

  it("restores stock once when customer and admin cancellations race", async () => {
    await seedCart([line({ quantity: 3 })]);
    const created = await postOrder(orderBody());

    expect((await Product.findById(product._id)).countInStock).toBe(7);

    const [customer, admin] = await Promise.all([
      cancelOrder(created.body.order._id),
      updateStatus(created.body.order._id, "cancelled"),
    ]);

    expect([customer.status, admin.status]).toEqual([200, 200]);
    expect((await Product.findById(product._id)).countInStock).toBe(10);

    const stored = await Order.findById(created.body.order._id);
    expect(stored.status).toBe("cancelled");
    expect(stored.stockRestored).toBe(true);
  });

  it("does not restore stock for an order that never reserved it", async () => {
    const order = await createOrderFor(customer._id);

    const cancelled = await updateStatus(order._id, "cancelled");

    expect(cancelled.status).toBe(200);
    expect((await Product.findById(product._id)).countInStock).toBe(10);
  });

  it("prevents two concurrent orders from selling the same unit", async () => {
    await Product.updateOne({ _id: product._id }, { countInStock: 1 });
    await seedCart([line({ quantity: 1 })]);
    await Cart.create({
      user: otherCustomer._id,
      products: [line({ quantity: 1 })],
      totalPrice: 0,
    });

    const [first, second] = await Promise.all([
      postOrder(orderBody(), customerToken),
      postOrder(orderBody(), otherToken),
    ]);
    const statuses = [first.status, second.status].sort((a, b) => a - b);

    expect(statuses).toEqual([201, 400]);
    expect((await Product.findById(product._id)).countInStock).toBe(0);
    expect(await Order.countDocuments()).toBe(1);
  });

  it("rolls back earlier reservations when a later line fails", async () => {
    const items = [
      { productId: product._id, name: "Order Shirt", quantity: 2 },
      {
        productId: discountedProduct._id,
        name: "Order Discounted Shirt",
        quantity: 99,
      },
    ];

    await expect(reserveStock(items)).rejects.toThrow(
      "Only 5 item(s) of Order Discounted Shirt are available"
    );
    expect((await Product.findById(product._id)).countInStock).toBe(10);
    expect((await Product.findById(discountedProduct._id)).countInStock).toBe(
      5
    );
  });
});

const createOrder = async ({ quantity = 1 } = {}) => {
  await seedCart([line({ quantity })]);
  const response = await postOrder(orderBody());

  expect(response.status).toBe(201);
  return response.body.order;
};

const cancelOrder = (orderId, token = customerToken) =>
  request(app)
    .patch(`/api/orders/${orderId}/cancel`)
    .set("Authorization", `Bearer ${token}`);

describe("PATCH /api/orders/:id/cancel", () => {
  it("cancels the caller's pending order and restores stock once", async () => {
    const order = await createOrder({ quantity: 2 });
    expect((await Product.findById(product._id)).countInStock).toBe(8);

    const response = await cancelOrder(order._id);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: "Order cancelled successfully",
    });
    expect(response.body.order).toMatchObject({
      _id: order._id,
      status: "cancelled",
      stockRestored: true,
    });
    expect((await Product.findById(product._id)).countInStock).toBe(10);

    // A retry is an idempotent success and must not return the stock twice.
    const retry = await cancelOrder(order._id);

    expect(retry.status).toBe(200);
    expect(retry.body.order.status).toBe("cancelled");
    expect((await Product.findById(product._id)).countInStock).toBe(10);
  });

  it("hides another customer's order", async () => {
    const order = await createOrder();

    const response = await cancelOrder(order._id, otherToken);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
    expect((await Order.findById(order._id)).status).toBe("pending");
    expect((await Product.findById(product._id)).countInStock).toBe(9);
  });

  it("refuses a paid order", async () => {
    const order = await createOrder();
    await Order.updateOne(
      { _id: order._id },
      { $set: { "payment.status": "paid" } }
    );

    const response = await cancelOrder(order._id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("A paid order cannot be cancelled");
    expect((await Order.findById(order._id)).status).toBe("pending");
  });

  it("refuses an order that is already being processed", async () => {
    const order = await createOrder();
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: "processing" } }
    );

    const response = await cancelOrder(order._id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "Only pending orders can be cancelled"
    );
    expect((await Order.findById(order._id)).status).toBe("processing");
  });

  it("requires authentication and a real order id", async () => {
    const order = await createOrder();

    const anonymous = await request(app).patch(
      `/api/orders/${order._id}/cancel`
    );
    expect(anonymous.status).toBe(401);

    const missing = await cancelOrder(new mongoose.Types.ObjectId().toString());
    expect(missing.status).toBe(404);

    const malformed = await cancelOrder("not-an-id");
    expect(malformed.status).toBe(404);
  });
});

describe("PATCH /api/orders/:id/refund", () => {
  const flagForRefund = async (orderId) =>
    Order.updateOne(
      { _id: orderId },
      { $set: { "payment.needsRefund": true } }
    );

  const refund = (orderId, token = adminToken) =>
    request(app)
      .patch(`/api/orders/${orderId}/refund`)
      .set("Authorization", `Bearer ${token}`);

  it("records a refund for a flagged order", async () => {
    const order = await createOrder();
    await flagForRefund(order._id);

    const response = await refund(order._id);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: "Order marked as refunded",
    });
    expect(response.body.order.payment).toMatchObject({
      status: "refunded",
      needsRefund: false,
    });
    expect(response.body.order.payment.refundedAt).toBeTruthy();

    const retry = await refund(order._id);

    expect(retry.status).toBe(409);
    expect(retry.body.message).toBe("This order does not need a refund");
  });

  it("is admin-only and rejects unflagged or unknown orders", async () => {
    const order = await createOrder();

    const customerAttempt = await refund(order._id, customerToken);
    expect(customerAttempt.status).toBe(403);

    const unflagged = await refund(order._id);
    expect(unflagged.status).toBe(409);

    const missing = await refund(new mongoose.Types.ObjectId().toString());
    expect(missing.status).toBe(404);
  });
});
