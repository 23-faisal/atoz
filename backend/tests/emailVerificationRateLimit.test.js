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

describe("email verification rate limiting", () => {
  it("rate-limits verify-email requests", async () => {
    const verify = () =>
      request(app)
        .post("/api/users/verify-email")
        .set("X-Forwarded-For", "203.0.113.10")
        .send({});

    for (let i = 0; i < 2; i += 1) {
      const response = await verify();
      expect(response.status).toBe(400);
    }

    const limited = await verify();
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual(RATE_LIMIT_BODY);
  });

  it("rate-limits resend-verification even without a session", async () => {
    const resend = () =>
      request(app)
        .post("/api/users/resend-verification")
        .set("X-Forwarded-For", "203.0.113.20");

    for (let i = 0; i < 2; i += 1) {
      const response = await resend();
      expect(response.status).toBe(401);
    }

    const limited = await resend();
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual(RATE_LIMIT_BODY);
  });
});
