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
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

vi.mock("../src/services/sslcommerz.service.js", () => ({
  createSslCommerzSession: vi.fn(),
}));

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
let Order;
let User;
let createSslCommerzSession;
let customer;
let customerToken;
let otherCustomer;
let otherToken;

const shippingAddress = {
  fullName: "Payment Buyer",
  phone: "01700000000",
  address: "1 Main Street",
  city: "Dhaka",
  country: "Bangladesh",
};

const makeOrder = (overrides = {}) =>
  Order.create({
    user: customer._id,
    items: [
      {
        productId: new mongoose.Types.ObjectId(),
        name: "Payment Shirt",
        image: "https://example.com/payment-shirt.jpg",
        price: 1250,
        size: "M",
        color: "Red",
        quantity: 2,
      },
    ],
    shippingAddress,
    payment: { method: "sslcommerz", status: "pending" },
    itemsPrice: 2500,
    shippingPrice: 0,
    taxPrice: 0,
    totalPrice: 2500,
    ...overrides,
  });

const postSession = (body, token = customerToken) => {
  const agent = request(app).post("/api/payments/session");
  return token ? agent.set("Authorization", `Bearer ${token}`).send(body) : agent.send(body);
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
  ({ default: User } = await import("../src/models/user.model.js"));
  ({ createSslCommerzSession } = await import(
    "../src/services/sslcommerz.service.js"
  ));

  customer = await User.create({
    name: "Payment Customer",
    email: "payment-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = jwt.sign(
    { _id: customer._id, role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  otherCustomer = await User.create({
    name: "Other Payment Customer",
    email: "other-payment-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  otherToken = jwt.sign(
    { _id: otherCustomer._id, role: otherCustomer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  vi.clearAllMocks();
  await Order.deleteMany({});
  createSslCommerzSession.mockResolvedValue({
    transactionId: "ATOZ-order-1-123",
    sessionKey: "session-1",
    gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/test",
  });
});

describe("POST /api/payments/session", () => {
  it("requires authentication", async () => {
    const response = await postSession({ orderId: "x" }, null);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("validates the request body", async () => {
    const response = await postSession({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("returns 404 for a malformed order id", async () => {
    const response = await postSession({ orderId: "not-an-id" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("returns 404 for an unknown order", async () => {
    const response = await postSession({
      orderId: new mongoose.Types.ObjectId().toString(),
    });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("does not start a session for another customer's order", async () => {
    const order = await makeOrder();
    const response = await postSession({ orderId: order._id }, otherToken);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("creates a session from the stored order and persists the reference", async () => {
    const order = await makeOrder();

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(200);
    expect(response.body.payment).toMatchObject({
      orderId: order._id.toString(),
      transactionId: "ATOZ-order-1-123",
      sessionKey: "session-1",
      gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/test",
      amount: 2500,
      currency: "BDT",
    });

    expect(createSslCommerzSession).toHaveBeenCalledTimes(1);
    const [{ order: passedOrder, customerEmail }] =
      createSslCommerzSession.mock.calls[0];
    expect(passedOrder.totalPrice).toBe(2500);
    expect(customerEmail).toBe("payment-customer@atoz.com");

    const stored = await Order.findById(order._id);
    expect(stored.payment.reference).toBe("session-1");
    expect(stored.payment.transactionId).toBe("ATOZ-order-1-123");
    expect(stored.payment.gatewayUrl).toBe(
      "https://sandbox.sslcommerz.com/EasyCheckOut/test"
    );
    expect(stored.payment.status).toBe("pending");

    const locked = await Order.findById(order._id).select(
      "+paymentSessionLockToken +paymentSessionLockExpiresAt"
    );
    expect(locked.paymentSessionLockToken).toBeUndefined();
    expect(locked.paymentSessionLockExpiresAt).toBeUndefined();
  });

  it("reuses the stored session on repeat requests", async () => {
    const order = await makeOrder();

    const first = await postSession({ orderId: order._id });
    const second = await postSession({ orderId: order._id });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.message).toBe("Payment session created");
    expect(second.body.payment).toEqual(first.body.payment);
    expect(createSslCommerzSession).toHaveBeenCalledTimes(1);

    const stored = await Order.findById(order._id);
    expect(stored.payment.transactionId).toBe("ATOZ-order-1-123");
    expect(stored.payment.reference).toBe("session-1");
  });

  it("refuses to reuse a stored session for a failed payment", async () => {
    const order = await makeOrder({
      payment: {
        method: "sslcommerz",
        status: "failed",
        transactionId: "ATOZ-failed-1",
        reference: "failed-session",
        gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/failed",
      },
    });

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Payment session already exists");
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("refuses to overwrite legacy session fields that cannot be reused", async () => {
    const order = await makeOrder({
      payment: {
        method: "sslcommerz",
        status: "pending",
        transactionId: "ATOZ-legacy-1",
        reference: "legacy-session",
      },
    });

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Payment session already exists");
    expect(createSslCommerzSession).not.toHaveBeenCalled();

    const stored = await Order.findById(order._id);
    expect(stored.payment.transactionId).toBe("ATOZ-legacy-1");
    expect(stored.payment.reference).toBe("legacy-session");
    expect(stored.payment.gatewayUrl).toBeUndefined();
  });

  it("uses only one provider session when creation requests race", async () => {
    const order = await makeOrder();
    let releaseSession;
    const gate = new Promise((resolve) => {
      releaseSession = resolve;
    });
    createSslCommerzSession.mockImplementationOnce(() => gate);

    const firstPromise = postSession({ orderId: order._id }).then(
      (response) => response
    );

    await vi.waitFor(() =>
      expect(createSslCommerzSession).toHaveBeenCalledTimes(1)
    );

    const second = await postSession({ orderId: order._id });

    releaseSession({
      transactionId: "ATOZ-winner-1",
      sessionKey: "winner-session",
      gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/winner",
    });
    const first = await firstPromise;

    expect(second.status).toBe(409);
    expect(second.body.message).toBe(
      "Payment session creation is already in progress"
    );
    expect(first.status).toBe(200);
    expect(createSslCommerzSession).toHaveBeenCalledTimes(1);

    const stored = await Order.findById(order._id);
    expect(stored.payment.transactionId).toBe("ATOZ-winner-1");
    expect(stored.payment.reference).toBe("winner-session");
    expect(stored.payment.gatewayUrl).toBe(
      "https://sandbox.sslcommerz.com/EasyCheckOut/winner"
    );
  });

  it("reclaims an expired session claim", async () => {
    const order = await makeOrder();
    await Order.updateOne(
      { _id: order._id },
      {
        $set: {
          paymentSessionLockToken: "stale-claim",
          paymentSessionLockExpiresAt: new Date(Date.now() - 60_000),
        },
      }
    );

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(200);
    expect(createSslCommerzSession).toHaveBeenCalledTimes(1);

    const stored = await Order.findById(order._id).select(
      "+paymentSessionLockToken +paymentSessionLockExpiresAt"
    );
    expect(stored.payment.transactionId).toBe("ATOZ-order-1-123");
    expect(stored.paymentSessionLockToken).toBeUndefined();
    expect(stored.paymentSessionLockExpiresAt).toBeUndefined();
  });

  it("does not persist a session when the order is cancelled while creating it", async () => {
    const order = await makeOrder();
    createSslCommerzSession.mockImplementationOnce(async () => {
      await Order.updateOne(
        { _id: order._id },
        { $set: { status: "cancelled" } }
      );
      return {
        transactionId: "ATOZ-cancelled-race",
        sessionKey: "cancelled-session",
        gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/cancelled",
      };
    });

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Cancelled orders cannot be paid");

    const stored = await Order.findById(order._id).select(
      "+paymentSessionLockToken +paymentSessionLockExpiresAt"
    );
    expect(stored.status).toBe("cancelled");
    expect(stored.payment.transactionId).toBeUndefined();
    expect(stored.payment.reference).toBeUndefined();
    expect(stored.payment.gatewayUrl).toBeUndefined();
    expect(stored.paymentSessionLockToken).toBeUndefined();
  });

  it("ignores any client-sent amount", async () => {
    const order = await makeOrder();

    const response = await postSession({
      orderId: order._id,
      amount: 1,
      totalPrice: 1,
    });

    expect(response.status).toBe(200);
    const [{ order: passedOrder }] = createSslCommerzSession.mock.calls[0];
    expect(passedOrder.totalPrice).toBe(2500);
    expect(response.body.payment.amount).toBe(2500);
  });

  it("refuses an already paid order", async () => {
    const order = await makeOrder({
      payment: { method: "sslcommerz", status: "paid" },
    });

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Order is already paid");
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("refuses a cancelled order", async () => {
    const order = await makeOrder({ status: "cancelled" });

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Cancelled orders cannot be paid");
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("refuses a cash-on-delivery order", async () => {
    const order = await makeOrder({
      payment: { method: "cod", status: "pending" },
    });

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "This order is not set up for online payment"
    );
    expect(createSslCommerzSession).not.toHaveBeenCalled();
  });

  it("releases the claim after a provider failure and allows a retry", async () => {
    const order = await makeOrder();
    createSslCommerzSession.mockRejectedValueOnce(
      Object.assign(new Error("provider down"), { statusCode: 502 })
    );

    const response = await postSession({ orderId: order._id });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Internal Server Error");

    const failed = await Order.findById(order._id).select(
      "+paymentSessionLockToken +paymentSessionLockExpiresAt"
    );
    expect(failed.payment.reference).toBeUndefined();
    expect(failed.payment.transactionId).toBeUndefined();
    expect(failed.payment.gatewayUrl).toBeUndefined();
    expect(failed.paymentSessionLockToken).toBeUndefined();
    expect(failed.paymentSessionLockExpiresAt).toBeUndefined();

    createSslCommerzSession.mockResolvedValueOnce({
      transactionId: "ATOZ-retry-1",
      sessionKey: "retry-session",
      gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/retry",
    });
    const retry = await postSession({ orderId: order._id });

    expect(retry.status).toBe(200);
    expect(createSslCommerzSession).toHaveBeenCalledTimes(2);
    expect((await Order.findById(order._id)).payment.transactionId).toBe(
      "ATOZ-retry-1"
    );
  });
});
