import { describe, expect, it } from "vitest";
import {
  SSLCOMMERZ_LIVE_URL,
  SSLCOMMERZ_SANDBOX_URL,
  loadSslCommerzConfig,
} from "../src/config/sslcommerz.js";
import {
  createSslCommerzSession,
  getSslCommerzConfig,
} from "../src/services/sslcommerz.service.js";

const validEnv = (overrides = {}) => ({
  SSLCZ_STORE_ID: "store-1",
  SSLCZ_STORE_PASSWD: "super-secret",
  SSLCZ_SUCCESS_URL: "https://shop.example.com/payment/success",
  SSLCZ_FAIL_URL: "https://shop.example.com/payment/failed",
  SSLCZ_CANCEL_URL: "https://shop.example.com/payment/cancelled",
  SSLCZ_IPN_URL: "https://api.example.com/api/payments/ipn",
  ...overrides,
});

describe("loadSslCommerzConfig", () => {
  it("defaults to the sandbox gateway", () => {
    const config = loadSslCommerzConfig(validEnv());

    expect(config).toMatchObject({
      storeId: "store-1",
      storePassword: "super-secret",
      isSandbox: true,
      baseUrl: SSLCOMMERZ_SANDBOX_URL,
      successUrl: "https://shop.example.com/payment/success",
      failUrl: "https://shop.example.com/payment/failed",
      cancelUrl: "https://shop.example.com/payment/cancelled",
      ipnUrl: "https://api.example.com/api/payments/ipn",
    });
  });

  it("selects the live gateway when sandbox is disabled", () => {
    const config = loadSslCommerzConfig(
      validEnv({ SSLCZ_IS_SANDBOX: "false" })
    );

    expect(config.isSandbox).toBe(false);
    expect(config.baseUrl).toBe(SSLCOMMERZ_LIVE_URL);
  });

  it("keeps sandbox enabled when the flag is true", () => {
    const config = loadSslCommerzConfig(
      validEnv({ SSLCZ_IS_SANDBOX: "true" })
    );

    expect(config.isSandbox).toBe(true);
    expect(config.baseUrl).toBe(SSLCOMMERZ_SANDBOX_URL);
  });

  it("fails fast when the store id is missing", () => {
    expect(() =>
      loadSslCommerzConfig(validEnv({ SSLCZ_STORE_ID: undefined }))
    ).toThrow(/SSLCZ_STORE_ID is required/);
  });

  it("fails fast when a callback URL is missing", () => {
    expect(() =>
      loadSslCommerzConfig(validEnv({ SSLCZ_IPN_URL: "" }))
    ).toThrow(/SSLCZ_IPN_URL is required/);
  });

  it("rejects malformed callback URLs", () => {
    expect(() =>
      loadSslCommerzConfig(validEnv({ SSLCZ_SUCCESS_URL: "not-a-url" }))
    ).toThrow(/SSLCZ_SUCCESS_URL must be a valid URL/);
  });

  it("rejects an unrecognised sandbox flag", () => {
    expect(() =>
      loadSslCommerzConfig(validEnv({ SSLCZ_IS_SANDBOX: "yes" }))
    ).toThrow(/SSLCZ_IS_SANDBOX/);
  });
});

describe("sslcommerz service stub", () => {
  it("returns the validated configuration", () => {
    expect(getSslCommerzConfig(validEnv())).toMatchObject({
      storeId: "store-1",
      isSandbox: true,
    });
  });

  it("does not pretend a checkout session was created", async () => {
    await expect(createSslCommerzSession()).rejects.toThrow(
      "SSLCommerz session creation is not implemented yet"
    );
  });
});
