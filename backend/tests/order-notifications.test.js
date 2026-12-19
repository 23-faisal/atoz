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

process.env.JWT_SECRET = "test-order-notification-secret";
process.env.CLIENT_URL = "https://shop.example.com/";
process.env.RESEND_API_KEY = "re_test_key";
process.env.EMAIL_FROM = "AtoZ <no-reply@example.com>";
process.env.AUTH_RATE_LIMIT_MAX = "1000";

const {
  sendOrderConfirmationEmailMock,
  sendOrderStatusEmailMock,
  getSslCommerzConfigMock,
  validateSslCommerzPaymentMock,
} = vi.hoisted(() => ({
  sendOrderConfirmationEmailMock: vi.fn(),
  sendOrderStatusEmailMock: vi.fn(),
  getSslCommerzConfigMock: vi.fn(),
  validateSslCommerzPaymentMock: vi.fn(),
}));

vi.mock("../src/services/email.service.js", async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    sendOrderConfirmationEmail: sendOrderConfirmationEmailMock,
    sendOrderStatusEmail: sendOrderStatusEmailMock,
  };
});

vi.mock("../src/services/sslcommerz.service.js", () => ({
  getSslCommerzConfig: getSslCommerzConfigMock,
  validateSslCommerzPayment: validateSslCommerzPaymentMock,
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
let Cart;
let Order;
let Product;
let User;
let customer;
let otherCustomer;
let admin;
let customerToken;
let otherToken;
let adminToken;
let product;

const shippingAddress = {
  fullName: "Notification Buyer",
  phone: "01700000000",
  address: "1 Main Street",
  city: "Dhaka",
  country: "Bangladesh",
};

const orderBody = (overrides = {}) => ({
  shippingAddress,
  ...overrides,
});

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
    name: "Notification Customer",
    email: "notification-customer@example.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = jwt.sign(
    { _id: customer._id, role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  otherCustomer = await User.create({
    name: "Other Notification Customer",
    email: "other-notification-customer@example.com",
    password: "hashed-password",
    role: "customer",
  });
  otherToken = jwt.sign(
    { _id: otherCustomer._id, role: otherCustomer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  admin = await User.create({
    name: "Notification Admin",
    email: "notification-admin@example.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = jwt.sign(
    { _id: admin._id, role: admin.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  product = await Product.create({
    name: "Notification Shirt",
    description: "Used by order notification tests.",
    price: 1000,
    countInStock: 20,
    sku: "NOTIFY-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    images: [{ url: "https://example.com/notify-shirt.jpg" }],
    user: new mongoose.Types.ObjectId(),
  });
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  vi.clearAllMocks();
  await Cart.deleteMany({});
  await Order.deleteMany({});
  await Product.updateOne({ _id: product._id }, { countInStock: 20 });

  sendOrderConfirmationEmailMock.mockResolvedValue({
    id: "order-confirmation-email",
    skipped: false,
  });
  sendOrderStatusEmailMock.mockResolvedValue({
    id: "order-status-email",
    skipped: false,
  });
  getSslCommerzConfigMock.mockReturnValue({
    storeId: "store-1",
    storePassword: "super-secret",
    isSandbox: true,
    baseUrl: "https://sandbox.sslcommerz.com",
  });
  validateSslCommerzPaymentMock.mockResolvedValue({
    status: "VALID",
    transactionId: "ATOZ-notify-1",
    amount: 2000,
    currency: "BDT",
  });
});

const seedCart = (quantity = 2) =>
  Cart.create({
    user: customer._id,
    products: [line({ quantity })],
    totalPrice: 0,
  });

const postOrder = (token = customerToken) =>
  request(app)
    .post("/api/orders")
    .set("Authorization", `Bearer ${token}`)
    .send(orderBody());

const createOrderFor = (userId, overrides = {}) =>
  Order.create({
    user: userId,
    items: [
      {
        productId: product._id,
        name: "Notification Shirt",
        image: "https://example.com/notify-shirt.jpg",
        price: 1000,
        size: "M",
        color: "Red",
        quantity: 2,
      },
    ],
    shippingAddress,
    payment: { method: "cod", status: "pending" },
    itemsPrice: 2000,
    shippingPrice: 0,
    taxPrice: 0,
    totalPrice: 2000,
    ...overrides,
  });

const updateStatus = (orderId, status, token = adminToken) =>
  request(app)
    .patch(`/api/orders/${orderId}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status });

const cancelOrder = (orderId, token = customerToken) =>
  request(app)
    .patch(`/api/orders/${orderId}/cancel`)
    .set("Authorization", `Bearer ${token}`);

const postIpn = (payload) =>
  request(app).post("/api/payments/ipn").type("form").send(payload);

const failureIpn = (overrides = {}) => ({
  tran_id: "ATOZ-notify-1",
  val_id: "",
  status: "FAILED",
  store_id: "store-1",
  amount: "",
  currency: "",
  ...overrides,
});

describe("order creation notifications", () => {
  it("sends one confirmation email with the customer and order link", async () => {
    await seedCart();

    const response = await postOrder();

    expect(response.status).toBe(201);
    expect(sendOrderConfirmationEmailMock).toHaveBeenCalledTimes(1);
    expect(sendOrderStatusEmailMock).not.toHaveBeenCalled();

    const payload = sendOrderConfirmationEmailMock.mock.calls[0][0];
    expect(payload).toMatchObject({
      to: customer.email,
      name: customer.name,
      orderUrl: `https://shop.example.com/orders/${response.body.order._id}/confirmation`,
    });
    expect(payload.order._id.toString()).toBe(response.body.order._id);
    expect(payload.order.totalPrice).toBe(2000);
  });

  it("keeps the order and clears the cart when delivery fails", async () => {
    await seedCart();
    sendOrderConfirmationEmailMock.mockRejectedValueOnce(
      new Error("provider down")
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const response = await postOrder();

      expect(response.status).toBe(201);
      expect(await Order.countDocuments()).toBe(1);
      expect((await Cart.findOne({ user: customer._id })).products).toEqual([]);

      const logged = warnSpy.mock.calls
        .map(([line]) => String(line))
        .join("\n");
      expect(logged).toContain('"event":"email_delivery_failed"');
      expect(logged).toContain('"type":"order_confirmation"');
      expect(logged).toContain(
        `"orderId":"${response.body.order._id}"`
      );
      expect(logged).not.toContain(customer.email);
      expect(logged).not.toContain(shippingAddress.address);
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe("order status notifications", () => {
  it("emails each real admin transition once and skips no-op retries", async () => {
    const order = await createOrderFor(customer._id);

    expect((await updateStatus(order._id, "processing")).status).toBe(200);
    expect((await updateStatus(order._id, "processing")).status).toBe(200);
    expect((await updateStatus(order._id, "shipped")).status).toBe(200);
    expect((await updateStatus(order._id, "delivered")).status).toBe(200);

    expect(sendOrderStatusEmailMock).toHaveBeenCalledTimes(3);
    const payloads = sendOrderStatusEmailMock.mock.calls.map(([payload]) => payload);

    expect(payloads.map((payload) => payload.status)).toEqual([
      "processing",
      "shipped",
      "delivered",
    ]);
    for (const payload of payloads) {
      expect(payload).toMatchObject({
        to: customer.email,
        name: customer.name,
        orderUrl: `https://shop.example.com/orders/${order._id}/confirmation`,
      });
    }
  });

  it("emails an admin cancellation but not a rejected transition", async () => {
    const cancelled = await createOrderFor(customer._id);
    const rejected = await createOrderFor(customer._id);

    const skipped = await updateStatus(rejected._id, "delivered");

    expect(skipped.status).toBe(400);
    expect(sendOrderStatusEmailMock).not.toHaveBeenCalled();

    const response = await updateStatus(cancelled._id, "cancelled");

    expect(response.status).toBe(200);
    expect(sendOrderStatusEmailMock).toHaveBeenCalledTimes(1);
    expect(sendOrderStatusEmailMock.mock.calls[0][0]).toMatchObject({
      to: customer.email,
      name: customer.name,
      status: "cancelled",
    });
  });

  it("emails a customer cancellation once and ignores idempotent retries", async () => {
    const order = await createOrderFor(customer._id);

    const first = await cancelOrder(order._id);
    const retry = await cancelOrder(order._id);

    expect(first.status).toBe(200);
    expect(retry.status).toBe(200);
    expect(sendOrderStatusEmailMock).toHaveBeenCalledTimes(1);
    expect(sendOrderStatusEmailMock.mock.calls[0][0]).toMatchObject({
      to: customer.email,
      name: customer.name,
      status: "cancelled",
    });
  });

  it("does not email when another customer cannot cancel the order", async () => {
    const order = await createOrderFor(customer._id);

    const response = await cancelOrder(order._id, otherToken);

    expect(response.status).toBe(404);
    expect(sendOrderStatusEmailMock).not.toHaveBeenCalled();
    expect((await Order.findById(order._id)).status).toBe("pending");
  });
});

describe("payment notifications", () => {
  it("emails one cancellation when a failed payment cancels the order", async () => {
    const order = await createOrderFor(customer._id, {
      payment: {
        method: "sslcommerz",
        status: "pending",
        transactionId: "ATOZ-notify-1",
      },
      stockReserved: true,
    });
    await Product.updateOne({ _id: product._id }, { countInStock: 18 });

    const first = await postIpn(failureIpn());
    const retry = await postIpn(failureIpn());

    expect(first.status).toBe(200);
    expect(first.body.message).toBe("Payment marked as failed");
    expect(retry.status).toBe(200);
    expect(sendOrderStatusEmailMock).toHaveBeenCalledTimes(1);
    expect(sendOrderStatusEmailMock.mock.calls[0][0]).toMatchObject({
      to: customer.email,
      name: customer.name,
      status: "cancelled",
    });

    const stored = await Order.findById(order._id);
    expect(stored.status).toBe("cancelled");
    expect(stored.payment.status).toBe("failed");
    expect(stored.stockRestored).toBe(true);
    expect((await Product.findById(product._id)).countInStock).toBe(20);
  });

  it("sends one cancellation email when failed payment callbacks race", async () => {
    await createOrderFor(customer._id, {
      payment: {
        method: "sslcommerz",
        status: "pending",
        transactionId: "ATOZ-notify-1",
      },
      stockReserved: true,
    });
    await Product.updateOne({ _id: product._id }, { countInStock: 18 });

    const [first, second] = await Promise.all([
      postIpn(failureIpn()),
      postIpn(failureIpn()),
    ]);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(sendOrderStatusEmailMock).toHaveBeenCalledTimes(1);
    expect((await Product.findById(product._id)).countInStock).toBe(20);
  });

  it("does not send status emails for payment confirmation or duplicate IPNs", async () => {
    const order = await createOrderFor(customer._id, {
      payment: {
        method: "sslcommerz",
        status: "pending",
        transactionId: "ATOZ-notify-1",
      },
    });

    const first = await postIpn({
      tran_id: "ATOZ-notify-1",
      val_id: "val-1",
      status: "VALID",
      store_id: "store-1",
      amount: "2000.00",
      currency: "BDT",
    });
    const retry = await postIpn({
      tran_id: "ATOZ-notify-1",
      val_id: "val-1",
      status: "VALID",
      store_id: "store-1",
      amount: "2000.00",
      currency: "BDT",
    });

    expect(first.status).toBe(200);
    expect(first.body.message).toBe("Payment confirmed");
    expect(retry.body.message).toBe("Payment already confirmed");
    expect(sendOrderStatusEmailMock).not.toHaveBeenCalled();
    expect(sendOrderConfirmationEmailMock).not.toHaveBeenCalled();
    expect((await Order.findById(order._id)).payment.status).toBe("paid");
  });
});
