process.env.API_RATE_LIMIT_MAX = "3";

import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

let app;

beforeAll(async () => {
  ({ default: app } = await import("../src/app.js"));
});

describe("default proxy trust", () => {
  it("ignores spoofed X-Forwarded-For headers", async () => {
    expect(app.get("trust proxy")).toBe(false);

    for (let i = 0; i < 3; i += 1) {
      const response = await request(app)
        .post("/api/users/logout")
        .set("X-Forwarded-For", `203.0.113.${i + 10}`);

      expect(response.status).toBe(200);
    }

    const limited = await request(app)
      .post("/api/users/logout")
      .set("X-Forwarded-For", "203.0.113.99");

    expect(limited.status).toBe(429);
  });
});
