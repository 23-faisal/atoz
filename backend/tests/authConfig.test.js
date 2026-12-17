import { describe, expect, it } from "vitest";

import { validateJwtSecret } from "../src/config/authConfig.js";

describe("validateJwtSecret", () => {
  it("accepts a non-empty secret in development and test", () => {
    expect(() => validateJwtSecret("dev-secret", "development")).not.toThrow();
    expect(() => validateJwtSecret("test-secret", "test")).not.toThrow();
    expect(() => validateJwtSecret("dev-secret", undefined)).not.toThrow();
  });

  it("accepts a random 32+ character secret in production", () => {
    expect(() =>
      validateJwtSecret("a".repeat(32), "production")
    ).not.toThrow();
    expect(() =>
      validateJwtSecret("a".repeat(48), " PRODUCTION ")
    ).not.toThrow();
  });

  it("rejects missing or whitespace-only secrets in every environment", () => {
    for (const env of ["development", "test", "production"]) {
      for (const value of [undefined, null, "", "   "]) {
        expect(() => validateJwtSecret(value, env)).toThrow(
          "JWT_SECRET is required"
        );
      }
    }
  });

  it("rejects short or placeholder secrets in production", () => {
    expect(() => validateJwtSecret("a".repeat(31), "production")).toThrow(
      "at least 32 characters in production"
    );
    expect(() =>
      validateJwtSecret("replace-with-a-long-random-secret", "production")
    ).toThrow("at least 32 characters in production");
  });
});
