import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { z } from "zod";
import User from "../src/models/user.model.js";
import { normalizeError } from "../src/utils/errorHandler.js";

describe("normalizeError", () => {
  it("maps Zod errors to 400 with field details", () => {
    const schema = z.object({
      name: z.string().min(1, "Name is required"),
      sizes: z.array(z.string()).min(1, "At least one size is required"),
    });

    const result = schema.safeParse({ name: "", sizes: [] });
    expect(result.success).toBe(false);

    const normalized = normalizeError(result.error);

    expect(normalized.statusCode).toBe(400);
    expect(normalized.message).toBe("Validation failed");
    expect(normalized.details).toEqual(
      expect.arrayContaining([
        { field: "name", message: "Name is required" },
        { field: "sizes", message: "At least one size is required" },
      ])
    );
  });

  it("maps Mongoose validation errors to 400 with field details", async () => {
    const user = new User({ name: "A", email: "not-an-email", password: "123" });
    const validationError = await user.validate().catch((error) => error);

    expect(validationError).toBeTruthy();

    const normalized = normalizeError(validationError);

    expect(normalized.statusCode).toBe(400);
    expect(normalized.message).toBe("Validation failed");
    expect(normalized.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "email" })])
    );
  });

  it("maps Mongoose CastErrors to a safe 400 without internal details", () => {
    const castError = new mongoose.Error.CastError(
      "ObjectId",
      "not-an-id",
      "_id"
    );

    const normalized = normalizeError(castError);

    expect(normalized.statusCode).toBe(400);
    expect(normalized.message).toBe("Invalid request value");
    expect(normalized.details).toBeUndefined();
    expect(normalized.message).not.toContain("not-an-id");
  });

  it("preserves known client status codes and messages", () => {
    const error = Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });

    const normalized = normalizeError(error);

    expect(normalized.statusCode).toBe(404);
    expect(normalized.message).toBe("Product not found");
  });

  it("maps unknown errors to 500 without leaking internal details", () => {
    const normalized = normalizeError(
      new Error("database credentials rejected")
    );

    expect(normalized.statusCode).toBe(500);
    expect(normalized.message).toBe("Internal Server Error");
    expect(normalized.details).toBeUndefined();
  });
});
