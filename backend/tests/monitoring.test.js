process.env.LOG_REQUESTS = "true";

import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import requestId from "../src/middlewares/requestId.middleware.js";
import errorMiddleware from "../src/middlewares/error.middleware.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let app;
let logSpy;
let errorSpy;

const buildErrorApp = () => {
  const testApp = express();
  testApp.use(express.json());
  testApp.use(requestId);
  testApp.post("/boom", (req, res, next) => {
    next(Object.assign(new Error("internal failure"), { statusCode: 500 }));
  });
  testApp.get("/bad", (req, res, next) => {
    next(Object.assign(new Error("Bad input"), { statusCode: 400 }));
  });
  testApp.get("/status-only", (req, res, next) => {
    next(Object.assign(new Error("Status only"), { status: 400 }));
  });
  testApp.use(errorMiddleware);
  return testApp;
};

beforeAll(async () => {
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  ({ default: app } = await import("../src/app.js"));
});

afterAll(() => {
  logSpy.mockRestore();
  errorSpy.mockRestore();
});

describe("request ids", () => {
  it("returns a unique id for every request", async () => {
    const first = await request(app).get("/");
    const second = await request(app).get("/");

    expect(first.headers["x-request-id"]).toMatch(UUID_PATTERN);
    expect(second.headers["x-request-id"]).toMatch(UUID_PATTERN);
    expect(first.headers["x-request-id"]).not.toBe(
      second.headers["x-request-id"]
    );
  });

  it("does not trust a client-supplied request id", async () => {
    const response = await request(app)
      .get("/")
      .set("x-request-id", "client-controlled");

    expect(response.headers["x-request-id"]).not.toBe("client-controlled");
    expect(response.headers["x-request-id"]).toMatch(UUID_PATTERN);
  });

  it("includes the id in the request log without secrets", async () => {
    logSpy.mockClear();

    const response = await request(app)
      .post("/api/products/create-product?token=query-secret")
      .set("Authorization", "Bearer header-secret")
      .send({ password: "body-secret" });

    const lines = logSpy.mock.calls.map(([line]) => String(line));
    const entry = lines
      .map((line) => JSON.parse(line))
      .find((item) => item.path === "/api/products/create-product");

    expect(entry).toMatchObject({
      level: "info",
      requestId: response.headers["x-request-id"],
      method: "POST",
      status: 401,
    });

    const logged = lines.join("\n");
    expect(logged).not.toContain("query-secret");
    expect(logged).not.toContain("header-secret");
    expect(logged).not.toContain("body-secret");
  });
});

describe("error logging", () => {
  it("logs unexpected failures once with request metadata", async () => {
    errorSpy.mockClear();

    const response = await request(buildErrorApp())
      .post("/boom?token=query-secret")
      .set("Authorization", "Bearer header-secret")
      .send({ password: "body-secret" });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("internal failure");
    expect(response.headers["x-request-id"]).toMatch(UUID_PATTERN);
    expect(errorSpy).toHaveBeenCalledTimes(1);

    const logged = String(errorSpy.mock.calls[0][0]);
    const entry = JSON.parse(logged);

    expect(entry).toMatchObject({
      level: "error",
      requestId: response.headers["x-request-id"],
      method: "POST",
      path: "/boom",
      status: 500,
      name: "Error",
      message: "internal failure",
    });
    expect(logged).not.toContain("query-secret");
    expect(logged).not.toContain("header-secret");
    expect(logged).not.toContain("body-secret");
  });

  it("does not log expected client errors as server errors", async () => {
    errorSpy.mockClear();

    const response = await request(buildErrorApp()).get("/bad");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Bad input");
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("returns a clean 400 envelope for malformed JSON", async () => {
    errorSpy.mockClear();

    const response = await request(app)
      .post("/api/users/login")
      .set("Content-Type", "application/json")
      .send("{bad json");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: "Malformed JSON body",
    });
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("returns a clean 413 envelope for oversized bodies", async () => {
    errorSpy.mockClear();

    const response = await request(app)
      .post("/api/users/login")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ email: "a".repeat(110000) }));

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      success: false,
      message: "Request body too large",
    });
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("honours middleware errors that expose .status", async () => {
    errorSpy.mockClear();

    const response = await request(buildErrorApp()).get("/status-only");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Status only");
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
