process.env.API_RATE_LIMIT_MAX = "3";

import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

let app;

beforeAll(async () => {
  ({ default: app } = await import("../src/app.js"));
});

const logout = () => request(app).post("/api/users/logout");

describe("global API rate limiting", () => {
  it("returns 429 with the standard envelope after the limit", async () => {
    for (let i = 0; i < 3; i += 1) {
      const response = await logout();
      expect(response.status).toBe(200);
    }

    const limited = await logout();

    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      success: false,
      message: "Too many API requests. Please try again later.",
    });
    expect(limited.headers["ratelimit-limit"]).toBe("3");
    expect(limited.headers["ratelimit-remaining"]).toBe("0");
    expect(limited.headers["retry-after"]).toBeDefined();
  });

  it("never rate-limits health probes", async () => {
    for (let i = 0; i < 5; i += 1) {
      const response = await request(app).get("/api/health");

      expect(response.status).toBe(503);
      expect(response.headers["ratelimit-limit"]).toBeUndefined();
    }
  });
});
