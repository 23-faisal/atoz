import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

process.env.CLIENT_URL = "http://localhost:5173";

let app;

beforeAll(async () => {
  ({ default: app } = await import("../src/app.js"));
});

describe("CORS policy", () => {
  it("allows the configured frontend origin with credentials", async () => {
    const response = await request(app)
      .get("/")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173"
    );
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("rejects an origin that is not allowlisted", async () => {
    const response = await request(app)
      .get("/")
      .set("Origin", "http://evil.example");

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Origin not allowed by CORS");
  });

  it("allows server-to-server requests without an Origin header", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
  });
});
