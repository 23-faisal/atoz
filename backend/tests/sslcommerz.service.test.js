import { describe, expect, it, vi } from "vitest";
import {
  buildTransactionId,
  createSslCommerzSession,
  validateSslCommerzPayment,
} from "../src/services/sslcommerz.service.js";

const config = {
  storeId: "store-1",
  storePassword: "super-secret",
  isSandbox: true,
  baseUrl: "https://sandbox.sslcommerz.com",
  successUrl: "https://shop.example.com/payment/success",
  failUrl: "https://shop.example.com/payment/failed",
  cancelUrl: "https://shop.example.com/payment/cancelled",
  ipnUrl: "https://api.example.com/api/payments/ipn",
};

const makeOrder = (overrides = {}) => ({
  _id: "order-1",
  totalPrice: 2500,
  items: [
    { name: "Order Shirt", quantity: 2 },
    { name: "Order Cap", quantity: 1 },
  ],
  shippingAddress: {
    fullName: "Test Buyer",
    phone: "01700000000",
    address: "1 Main Street",
    city: "Dhaka",
    country: "Bangladesh",
  },
  ...overrides,
});

const successResponse = (overrides = {}) => ({
  ok: true,
  json: async () => ({
    status: "SUCCESS",
    sessionkey: "session-1",
    GatewayPageURL: "https://sandbox.sslcommerz.com/EasyCheckOut/test",
    ...overrides,
  }),
});

describe("createSslCommerzSession", () => {
  it("posts the server-side order details to the gateway", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(successResponse());

    const result = await createSslCommerzSession({
      order: makeOrder(),
      customerEmail: "buyer@example.com",
      config,
      fetchImpl,
      transactionId: "ATOZ-order-1-123",
    });

    expect(result).toEqual({
      transactionId: "ATOZ-order-1-123",
      sessionKey: "session-1",
      gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/test",
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe(
      "https://sandbox.sslcommerz.com/gwprocess/v4/api.php"
    );
    expect(options.method).toBe("POST");
    expect(options.headers["Content-Type"]).toBe(
      "application/x-www-form-urlencoded"
    );

    const body = new URLSearchParams(options.body);
    expect(body.get("store_id")).toBe("store-1");
    expect(body.get("store_passwd")).toBe("super-secret");
    expect(body.get("total_amount")).toBe("2500.00");
    expect(body.get("currency")).toBe("BDT");
    expect(body.get("tran_id")).toBe("ATOZ-order-1-123");
    expect(body.get("cus_email")).toBe("buyer@example.com");
    expect(body.get("cus_city")).toBe("Dhaka");
    expect(body.get("num_of_item")).toBe("3");
    expect(body.get("product_name")).toBe("Order Shirt, Order Cap");
    expect(body.get("value_a")).toBe("order-1");
    expect(body.get("success_url")).toBe(config.successUrl);
    expect(body.get("ipn_url")).toBe(config.ipnUrl);
  });

  it("rejects a provider response that did not start a session", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "FAILED", failedreason: "Invalid store" }),
    });

    await expect(
      createSslCommerzSession({ order: makeOrder(), config, fetchImpl })
    ).rejects.toMatchObject({
      statusCode: 502,
      message: "Could not start the payment session",
    });
  });

  it("rejects a non-http gateway redirect", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        successResponse({ GatewayPageURL: "javascript:alert(1)" })
      );

    await expect(
      createSslCommerzSession({ order: makeOrder(), config, fetchImpl })
    ).rejects.toMatchObject({ statusCode: 502 });
  });

  it("wraps network failures", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("ECONNRESET"));

    await expect(
      createSslCommerzSession({ order: makeOrder(), config, fetchImpl })
    ).rejects.toMatchObject({
      statusCode: 502,
      message: "Could not reach the payment provider",
    });
  });

  it("refuses an invalid order total without calling the gateway", async () => {
    const fetchImpl = vi.fn();

    await expect(
      createSslCommerzSession({
        order: makeOrder({ totalPrice: 0 }),
        config,
        fetchImpl,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("builds a transaction id from the order", () => {
    expect(buildTransactionId({ _id: "abc" })).toMatch(/^ATOZ-abc-\d+$/);
  });
});

describe("validateSslCommerzPayment", () => {
  it("exchanges the validation id for the gateway record", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "VALID",
        tran_id: "ATOZ-order-1-123",
        amount: "2500.00",
        currency: "BDT",
      }),
    });

    const result = await validateSslCommerzPayment({
      valId: "val-1",
      config,
      fetchImpl,
    });

    expect(result).toEqual({
      status: "VALID",
      transactionId: "ATOZ-order-1-123",
      amount: 2500,
      currency: "BDT",
    });

    const url = new URL(fetchImpl.mock.calls[0][0]);
    expect(url.pathname).toBe("/validator/api/validationserverAPI.php");
    expect(url.searchParams.get("val_id")).toBe("val-1");
    expect(url.searchParams.get("store_id")).toBe("store-1");
    expect(url.searchParams.get("store_passwd")).toBe("super-secret");
    expect(url.searchParams.get("format")).toBe("json");
  });

  it("rejects a validation id that the gateway does not accept", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "INVALID_TRANSACTION" }),
    });

    await expect(
      validateSslCommerzPayment({ valId: "val-1", config, fetchImpl })
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Payment validation failed",
    });
  });

  it("requires a validation id", async () => {
    const fetchImpl = vi.fn();

    await expect(
      validateSslCommerzPayment({ config, fetchImpl })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("wraps validation network failures", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("ETIMEDOUT"));

    await expect(
      validateSslCommerzPayment({ valId: "val-1", config, fetchImpl })
    ).rejects.toMatchObject({
      statusCode: 502,
      message: "Could not verify the payment",
    });
  });
});
