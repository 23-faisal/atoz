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
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

import { failOrderPaymentWithResult } from "../src/services/order.service.js";

vi.mock("../src/services/sslcommerz.service.js", () => ({
  createSslCommerzSession: vi.fn(),
  getSslCommerzConfig: vi.fn(),
  validateSslCommerzPayment: vi.fn(),
}));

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
let getSslCommerzConfig;
let validateSslCommerzPayment;
let customer;
let product;

const shippingAddress = {
  fullName: "IPN Buyer",
  phone: "01700000000",
  address: "1 Main Street",
  city: "Dhaka",
  country: "Bangladesh",
};

const makeOrder = (overrides = {}) => {
  const { payment, ...rest } = overrides;

  return Order.create({
    user: customer._id,
    items: [
      {
        productId: product._id,
        name: "IPN Shirt",
        image: "https://example.com/ipn-shirt.jpg",
        price: 1250,
        size: "M",
        color: "Red",
        quantity: 2,
      },
    ],
    shippingAddress,
    payment: {
      method: "sslcommerz",
      status: "pending",
      transactionId: "ATOZ-ipn-1",
      ...payment,
    },
    itemsPrice: 2500,
    shippingPrice: 0,
    taxPrice: 0,
    totalPrice: 2500,
    ...rest,
  });
};

const validIpn = (overrides = {}) => ({
  tran_id: "ATOZ-ipn-1",
  val_id: "val-1",
  status: "VALID",
  store_id: "store-1",
  amount: "2500.00",
  currency: "BDT",
  ...overrides,
});

const postIpn = (payload) =>
  request(app).post("/api/payments/ipn").type("form").send(payload);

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
  ({ getSslCommerzConfig, validateSslCommerzPayment } = await import(
    "../src/services/sslcommerz.service.js"
  ));

  customer = await User.create({
    name: "IPN Customer",
    email: "ipn-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });

  product = await Product.create({
    name: "IPN Shirt",
    description: "Used by IPN tests.",
    price: 1250,
    countInStock: 5,
    sku: "IPN-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    images: [{ url: "https://example.com/ipn-shirt.jpg" }],
    user: new mongoose.Types.ObjectId(),
  });
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  vi.clearAllMocks();
  await Order.deleteMany({});
  await Product.updateOne({ _id: product._id }, { countInStock: 5 });

  getSslCommerzConfig.mockReturnValue({
    storeId: "store-1",
    storePassword: "super-secret",
    isSandbox: true,
    baseUrl: "https://sandbox.sslcommerz.com",
  });
  validateSslCommerzPayment.mockResolvedValue({
    status: "VALID",
    transactionId: "ATOZ-ipn-1",
    amount: 2500,
    currency: "BDT",
  });
});

describe("POST /api/payments/ipn", () => {
  it("marks the order paid after the gateway validates the transaction", async () => {
    const order = await makeOrder();

    const response = await postIpn(validIpn());

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Payment confirmed");
    expect(validateSslCommerzPayment).toHaveBeenCalledWith({
      valId: "val-1",
      config: expect.objectContaining({ storeId: "store-1" }),
    });

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("paid");
    expect(stored.payment.paidAt).toBeInstanceOf(Date);
  });

  it("does not mark a cancelled order paid and logs the conflict", async () => {
    const order = await makeOrder({ status: "cancelled", stockRestored: true });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const response = await postIpn(validIpn());

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "Payment received for a cancelled order"
      );

      const stored = await Order.findById(order._id);
      expect(stored.status).toBe("cancelled");
      expect(stored.payment.status).toBe("pending");
      expect(stored.payment.paidAt).toBeUndefined();
      expect(stored.payment.needsRefund).toBe(true);

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warnSpy.mock.calls[0][0]))).toMatchObject({
        level: "warn",
        event: "payment_after_cancellation",
        orderId: order._id.toString(),
        transactionId: "ATOZ-ipn-1",
        amount: 2500,
      });
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("treats duplicate notifications as a no-op", async () => {
    const order = await makeOrder();

    await postIpn(validIpn());
    const first = await Order.findById(order._id);

    const second = await postIpn(validIpn());

    expect(second.status).toBe(200);
    expect(second.body.message).toBe("Payment already confirmed");
    expect(validateSslCommerzPayment).toHaveBeenCalledTimes(1);

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("paid");
    expect(stored.payment.paidAt.getTime()).toBe(first.payment.paidAt.getTime());
  });

  it("rejects a notification whose amount does not match the order", async () => {
    const order = await makeOrder();

    const response = await postIpn(validIpn({ amount: "1.00" }));

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid payment notification");
    expect(validateSslCommerzPayment).not.toHaveBeenCalled();

    expect((await Order.findById(order._id)).payment.status).toBe("pending");
  });

  it("rejects a forged success when gateway validation fails", async () => {
    const order = await makeOrder();
    validateSslCommerzPayment.mockRejectedValue(
      Object.assign(new Error("Payment validation failed"), {
        statusCode: 400,
      })
    );

    const response = await postIpn(validIpn());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Payment validation failed");

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("pending");
    expect(stored.payment.paidAt).toBeUndefined();
  });

  it("rejects a gateway record for a different transaction", async () => {
    const order = await makeOrder();
    validateSslCommerzPayment.mockResolvedValue({
      status: "VALID",
      transactionId: "ATOZ-someone-else",
      amount: 2500,
      currency: "BDT",
    });

    const response = await postIpn(validIpn());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid payment notification");
    expect((await Order.findById(order._id)).payment.status).toBe("pending");
  });

  it("rejects a gateway record with the wrong amount", async () => {
    const order = await makeOrder();
    validateSslCommerzPayment.mockResolvedValue({
      status: "VALID",
      transactionId: "ATOZ-ipn-1",
      amount: 1,
      currency: "BDT",
    });

    const response = await postIpn(validIpn());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid payment notification");
    expect((await Order.findById(order._id)).payment.status).toBe("pending");
  });

  it("rejects a notification for another store", async () => {
    const order = await makeOrder();

    const response = await postIpn(validIpn({ store_id: "attacker-store" }));

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid payment notification");
    expect(validateSslCommerzPayment).not.toHaveBeenCalled();
    expect((await Order.findById(order._id)).payment.status).toBe("pending");
  });

  it("requires a store id on success callbacks", async () => {
    const order = await makeOrder();
    const payload = validIpn();
    delete payload.store_id;

    const response = await postIpn(payload);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(validateSslCommerzPayment).not.toHaveBeenCalled();
    expect((await Order.findById(order._id)).payment.status).toBe("pending");
  });

  it("does not cancel or restore stock for a failure callback without a store id", async () => {
    const order = await makeOrder({ stockReserved: true });
    await Product.updateOne({ _id: product._id }, { countInStock: 3 });
    const payload = validIpn({ status: "FAILED", val_id: "", amount: "" });
    delete payload.store_id;

    const response = await postIpn(payload);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(validateSslCommerzPayment).not.toHaveBeenCalled();

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("pending");
    expect(stored.status).toBe("pending");
    expect(stored.stockRestored).toBe(false);
    expect((await Product.findById(product._id)).countInStock).toBe(3);
  });

  it("does not cancel or restore stock for a failure callback from another store", async () => {
    const order = await makeOrder({ stockReserved: true });
    await Product.updateOne({ _id: product._id }, { countInStock: 3 });

    const response = await postIpn(
      validIpn({
        status: "FAILED",
        val_id: "",
        amount: "",
        store_id: "attacker-store",
      })
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid payment notification");
    expect(validateSslCommerzPayment).not.toHaveBeenCalled();

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("pending");
    expect(stored.status).toBe("pending");
    expect(stored.stockRestored).toBe(false);
    expect((await Product.findById(product._id)).countInStock).toBe(3);
  });

  it("returns 404 for an unknown transaction", async () => {
    const response = await postIpn(
      validIpn({ tran_id: "ATOZ-does-not-exist" })
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Order not found");
  });

  it("validates the callback body", async () => {
    const response = await postIpn({ status: "VALID" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects an unsupported status", async () => {
    const order = await makeOrder();

    const response = await postIpn(
      validIpn({ status: "SOMETHING_ELSE", tran_id: order.payment.transactionId })
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Unsupported payment status");
  });

  it("cancels an unpaid order and restores stock on failure", async () => {
    const order = await makeOrder({ stockReserved: true });
    await Product.updateOne({ _id: product._id }, { countInStock: 3 });

    const response = await postIpn(
      validIpn({ status: "FAILED", val_id: "", amount: "" })
    );

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Payment marked as failed");

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("failed");
    expect(stored.status).toBe("cancelled");
    expect(stored.stockRestored).toBe(true);

    const stocked = await Product.findById(product._id);
    expect(stocked.countInStock).toBe(5);
  });

  it("restores stock once when duplicate failure callbacks race", async () => {
    const order = await makeOrder({ stockReserved: true });
    await Product.updateOne({ _id: product._id }, { countInStock: 3 });

    const failure = validIpn({ status: "FAILED", val_id: "", amount: "" });
    const [first, second] = await Promise.all([postIpn(failure), postIpn(failure)]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("failed");
    expect(stored.status).toBe("cancelled");
    expect(stored.stockRestored).toBe(true);
    expect((await Product.findById(product._id)).countInStock).toBe(5);
  });

  it("never overwrites a paid payment in the failure transition", async () => {
    const order = await makeOrder();
    await Order.updateOne(
      { _id: order._id },
      { $set: { "payment.status": "paid" } }
    );

    const result = await failOrderPaymentWithResult({ orderId: order._id });

    expect(result).toMatchObject({ alreadyPaid: true, changed: false });
    expect((await Order.findById(order._id)).payment.status).toBe("paid");
  });

  it("does not alter a paid order when a later failure arrives", async () => {
    const order = await makeOrder();

    await postIpn(validIpn());
    const paid = await Order.findById(order._id);

    const response = await postIpn(
      validIpn({ status: "FAILED", val_id: "", amount: "" })
    );

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Payment already confirmed");

    const stored = await Order.findById(order._id);
    expect(stored.payment.status).toBe("paid");
    expect(stored.status).toBe(paid.status);
  });
});
