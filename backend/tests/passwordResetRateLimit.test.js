process.env.TRUST_PROXY = "1";
process.env.AUTH_RATE_LIMIT_MAX = "2";
process.env.LOG_REQUESTS = "false";

import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

let app;

beforeAll(async () => {
  ({ default: app } = await import("../src/app.js"));
});

const RATE_LIMIT_BODY = {
  success: false,
  message: "Too many authentication attempts. Please try again later.",
};

describe("password reset rate limiting", () => {
  it("rate-limits forgot-password requests", async () => {
    const forgot = () =>
      request(app)
        .post("/api/users/forgot-password")
        .set("X-Forwarded-For", "203.0.113.30")
        .send({});

    for (let i = 0; i < 2; i += 1) {
      const response = await forgot();
      expect(response.status).toBe(400);
    }

    const limited = await forgot();
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual(RATE_LIMIT_BODY);
  });

  it("rate-limits reset-password requests", async () => {
    const reset = () =>
      request(app)
        .post("/api/users/reset-password")
        .set("X-Forwarded-For", "203.0.113.40")
        .send({});

    for (let i = 0; i < 2; i += 1) {
      const response = await reset();
      expect(response.status).toBe(400);
    }

    const limited = await reset();
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual(RATE_LIMIT_BODY);
  });
});
