import { describe, expect, it } from "vitest";

import {
  DEFAULT_APP_URL,
  isValidEmailAddress,
  isValidFromAddress,
  loadEmailConfig,
  resolveAppUrl,
  validateEmailConfig,
} from "../src/config/email.js";

const validEnv = (overrides = {}) => ({
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "AtoZ <no-reply@example.com>",
  ...overrides,
});

describe("email configuration", () => {
  it("disables delivery when no email settings are present", () => {
    const config = loadEmailConfig({});

    expect(config).toEqual({ enabled: false, appUrl: DEFAULT_APP_URL });
  });

  it("loads validated Resend settings", () => {
    const config = loadEmailConfig(
      validEnv({
        EMAIL_REPLY_TO: "support@example.com",
        CLIENT_URL: "https://shop.example.com/",
      })
    );

    expect(config).toEqual({
      enabled: true,
      apiKey: "re_test_key",
      from: "AtoZ <no-reply@example.com>",
      replyTo: "support@example.com",
      appUrl: "https://shop.example.com",
    });
  });

  it("accepts a bare sender address and first origin from CLIENT_URL", () => {
    const config = loadEmailConfig(
      validEnv({
        EMAIL_FROM: "no-reply@example.com",
        CLIENT_URL: "https://shop.example.com, https://admin.example.com",
      })
    );

    expect(config.from).toBe("no-reply@example.com");
    expect(config.appUrl).toBe("https://shop.example.com");
  });

  it("requires the API key and sender together", () => {
    expect(() =>
      loadEmailConfig({ EMAIL_FROM: "AtoZ <no-reply@example.com>" })
    ).toThrow("RESEND_API_KEY is required when email settings are configured");

    expect(() =>
      loadEmailConfig({ RESEND_API_KEY: "re_test_key" })
    ).toThrow("EMAIL_FROM is required when RESEND_API_KEY is set");

    expect(() =>
      loadEmailConfig({ EMAIL_REPLY_TO: "support@example.com" })
    ).toThrow("RESEND_API_KEY is required when email settings are configured");
  });

  it("rejects malformed sender and reply-to addresses", () => {
    expect(() =>
      loadEmailConfig(validEnv({ EMAIL_FROM: "not-an-email" }))
    ).toThrow("EMAIL_FROM must be a valid email address");
    expect(() =>
      loadEmailConfig(validEnv({ EMAIL_FROM: "AtoZ <not-an-email>" }))
    ).toThrow("EMAIL_FROM must be a valid email address");
    expect(() =>
      loadEmailConfig(validEnv({ EMAIL_REPLY_TO: "support@example" }))
    ).toThrow("EMAIL_REPLY_TO must be a valid email address");
    expect(isValidFromAddress("AtoZ\r\nBcc: evil@example.com")).toBe(false);
    expect(isValidEmailAddress("user@example.com\nBcc: evil@example.com")).toBe(
      false
    );
  });

  it("falls back to RENDER_EXTERNAL_URL for Render monolith deployments", () => {
    expect(
      resolveAppUrl({ RENDER_EXTERNAL_URL: "https://atoz.onrender.com/" })
    ).toBe("https://atoz.onrender.com");
    expect(
      resolveAppUrl({
        CLIENT_URL: "https://shop.example.com",
        RENDER_EXTERNAL_URL: "https://atoz.onrender.com",
      })
    ).toBe("https://shop.example.com");
  });

  it("rejects malformed CLIENT_URL values used for email links", () => {
    expect(() => resolveAppUrl({ CLIENT_URL: "not-a-url" })).toThrow(
      "CLIENT_URL must be a valid http(s) URL for email links"
    );
    expect(() =>
      resolveAppUrl({ CLIENT_URL: "ftp://shop.example.com" })
    ).toThrow("CLIENT_URL must be a valid http(s) URL for email links");
  });

  it("requires email delivery and a real key in production", () => {
    expect(() => validateEmailConfig({ NODE_ENV: "production" })).toThrow(
      "RESEND_API_KEY and EMAIL_FROM are required in production"
    );

    expect(() =>
      validateEmailConfig({
        NODE_ENV: "production",
        ...validEnv({ RESEND_API_KEY: "re_your_api_key" }),
      })
    ).toThrow("RESEND_API_KEY must be replaced with a real Resend API key");

    expect(() =>
      validateEmailConfig({ NODE_ENV: "production", ...validEnv() })
    ).not.toThrow();
  });

  it("allows missing email settings outside production", () => {
    expect(() => validateEmailConfig({ NODE_ENV: "development" })).not.toThrow();
    expect(() => validateEmailConfig({ NODE_ENV: "test" })).not.toThrow();
    expect(() =>
      validateEmailConfig({
        NODE_ENV: "development",
        EMAIL_FROM: "no-reply@example.com",
      })
    ).toThrow("RESEND_API_KEY is required");
  });
});
