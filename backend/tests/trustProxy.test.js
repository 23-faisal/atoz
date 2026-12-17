process.env.TRUST_PROXY = "1";
process.env.API_RATE_LIMIT_MAX = "2";

import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

import {
  resolveTrustProxy,
  validateTrustProxy,
} from "../src/config/trustProxy.js";

let app;

beforeAll(async () => {
  ({ default: app } = await import("../src/app.js"));
});

const logout = (forwardedFor) =>
  request(app)
    .post("/api/users/logout")
    .set("X-Forwarded-For", forwardedFor);

describe("resolveTrustProxy", () => {
  it("disables trust by default and rejects permissive values", () => {
    expect(resolveTrustProxy(undefined)).toBe(false);
    expect(resolveTrustProxy("")).toBe(false);
    expect(resolveTrustProxy("false")).toBe(false);
    expect(resolveTrustProxy("0")).toBe(false);
    expect(resolveTrustProxy("true")).toBe(false);
    expect(resolveTrustProxy("*")).toBe(false);
    expect(resolveTrustProxy("1.2.3.4/33")).toBe(false);
    expect(resolveTrustProxy("loopback, not-an-ip")).toBe(false);
  });

  it("accepts hop counts and explicit trusted proxy entries", () => {
    expect(resolveTrustProxy("2")).toBe(2);
    expect(resolveTrustProxy("loopback, 10.0.0.0/8, 192.168.1.10")).toEqual([
      "loopback",
      "10.0.0.0/8",
      "192.168.1.10",
    ]);
    expect(resolveTrustProxy("::1, fe80::/10")).toEqual(["::1", "fe80::/10"]);
  });
});

describe("validateTrustProxy", () => {
  it("accepts unset, disabled, and valid settings", () => {
    expect(validateTrustProxy(undefined)).toBe(false);
    expect(validateTrustProxy("")).toBe(false);
    expect(validateTrustProxy("false")).toBe(false);
    expect(validateTrustProxy("0")).toBe(false);
    expect(validateTrustProxy("1")).toBe(1);
    expect(validateTrustProxy("loopback, 10.0.0.0/8")).toEqual([
      "loopback",
      "10.0.0.0/8",
    ]);
  });

  it("throws for permissive or malformed settings", () => {
    for (const value of [
      "true",
      "*",
      "-1",
      "not-an-ip",
      "1.2.3.4/33",
      "loopback, not-an-ip",
    ]) {
      expect(() => validateTrustProxy(value)).toThrow(
        "Invalid TRUST_PROXY value"
      );
    }

    expect(() => validateTrustProxy(1)).toThrow("Invalid TRUST_PROXY value");
  });
});

describe("trusted proxy rate-limit keys", () => {
  it("uses the forwarded client IP when one proxy hop is trusted", async () => {
    expect(app.get("trust proxy")).toBe(1);

    for (let i = 0; i < 2; i += 1) {
      const response = await logout("203.0.113.10");
      expect(response.status).toBe(200);
    }

    const limited = await logout("203.0.113.10");
    expect(limited.status).toBe(429);

    const otherClient = await logout("203.0.113.20");
    expect(otherClient.status).toBe(200);
  });
});
