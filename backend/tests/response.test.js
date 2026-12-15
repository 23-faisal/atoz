import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { paginationMeta, sendSuccess } from "../src/utils/response.js";

// The app mounts the request logger; keep test output quiet.
process.env.LOG_REQUESTS = "false";

const buildResponse = () => {
  const response = {
    statusCode: 200,
    body: undefined,
    status: vi.fn((code) => {
      response.statusCode = code;
      return response;
    }),
    json: vi.fn((payload) => {
      response.body = payload;
      return response;
    }),
  };

  return response;
};

describe("sendSuccess", () => {
  it("defaults to 200 and returns the standard envelope", () => {
    const res = buildResponse();

    sendSuccess(res, { message: "Products fetched successfully" });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: "Products fetched successfully",
    });
  });

  it("keeps resource fields at the top level", () => {
    const res = buildResponse();

    sendSuccess(res, {
      status: 201,
      message: "Order created successfully",
      data: { order: { _id: "abc" }, totalPrice: 1200 },
    });

    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      order: { _id: "abc" },
      totalPrice: 1200,
      success: true,
      message: "Order created successfully",
    });
  });

  it("never lets resource fields override the envelope", () => {
    const res = buildResponse();

    sendSuccess(res, {
      message: "Cart fetched successfully",
      data: { success: false, message: "nope", cart: { products: [] } },
    });

    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe("Cart fetched successfully");
    expect(res.body.cart).toEqual({ products: [] });
  });
});

describe("paginationMeta", () => {
  it("reports the page metadata used by every list endpoint", () => {
    expect(paginationMeta({ total: 42, page: 2, pageSize: 20 })).toEqual({
      total: 42,
      page: 2,
      pageSize: 20,
      totalPages: 3,
    });
  });

  it("does not add a partial page for exact divisions", () => {
    expect(
      paginationMeta({ total: 40, page: 1, pageSize: 20 }).totalPages
    ).toBe(2);
  });

  it("reports zero pages when nothing matched", () => {
    expect(paginationMeta({ total: 0, page: 1, pageSize: 20 })).toEqual({
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });
  });
});

describe("success envelope", () => {
  it("is used by the health route", async () => {
    const { default: app } = await import("../src/app.js");

    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Welcome to the backend server",
    });
  });
});
