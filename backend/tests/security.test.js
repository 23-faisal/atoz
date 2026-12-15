process.env.AUTH_RATE_LIMIT_MAX = "4";
process.env.CART_RATE_LIMIT_MAX = "2";
process.env.LOG_REQUESTS = "true";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

let app;
let logSpy;

beforeAll(async () => {
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  ({ default: app } = await import("../src/app.js"));
});

afterAll(() => {
  logSpy.mockRestore();
});

describe("security headers", () => {
  it("sets Helmet headers and hides x-powered-by", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(response.headers["content-security-policy"]).toBeDefined();
    expect(response.headers["strict-transport-security"]).toBeDefined();
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("request logging", () => {
  it("logs method, path, status, and duration without sensitive fields", async () => {
    logSpy.mockClear();

    const response = await request(app)
      .post("/api/products/create-product?token=query-secret")
      .set("Authorization", "Bearer header-secret")
      .send({
        email: "logger@atoz.com",
        password: "super-secret-password",
        token: "body-secret",
      });

    expect(response.status).toBe(401);

    const logged = logSpy.mock.calls.map(([line]) => String(line)).join("\n");
    expect(logged).toContain('"method":"POST"');
    expect(logged).toContain('"path":"/api/products/create-product"');
    expect(logged).toContain('"status":401');
    expect(logged).toContain('"durationMs"');
    expect(logged).not.toContain("super-secret-password");
    expect(logged).not.toContain("query-secret");
    expect(logged).not.toContain("header-secret");
    expect(logged).not.toContain("body-secret");
  });
});

describe("auth rate limiting", () => {
  it("returns 429 after too many login attempts", async () => {
    const attempt = () =>
      request(app).post("/api/users/login").send({
        email: "not-an-email",
        password: "wrong-password",
      });

    for (let i = 0; i < 4; i += 1) {
      const response = await attempt();
      expect(response.status).toBe(400);
    }

    const limited = await attempt();

    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    });
    expect(limited.headers["ratelimit-limit"]).toBe("4");
  });
});

describe("cart rate limiting", () => {
  it("returns 429 after too many cart requests", async () => {
    const first = await request(app).get("/api/cart");
    const second = await request(app).get("/api/cart");
    const limited = await request(app).get("/api/cart");

    expect(first.status).toBe(400);
    expect(second.status).toBe(400);
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      success: false,
      message: "Too many cart requests. Please try again later.",
    });
  });
});
