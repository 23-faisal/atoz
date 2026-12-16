import mongoose from "mongoose";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

import app from "../src/app.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/health", () => {
  it("reports a healthy service and database", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(1);

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Service healthy",
      status: "ok",
      database: "connected",
    });
  });

  it("returns 503 when the database is not connected", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(0);

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: "Service unavailable",
      status: "degraded",
      database: "disconnected",
    });
  });

  it("does not expose internal configuration", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(0);

    const response = await request(app).get("/api/health");

    const body = JSON.stringify(response.body);
    expect(body).not.toContain("MONGO_URI");
    expect(body).not.toContain("JWT_SECRET");
    expect(body).not.toContain("mongodb");
    expect(body).not.toContain("stack");
  });
});
