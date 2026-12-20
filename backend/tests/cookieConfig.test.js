import { describe, expect, it } from "vitest";

import {
  resolveCookieSameSite,
  validateCookieSameSite,
} from "../src/config/cookieConfig.js";
import {
  clearAuthCookies,
  setAuthCookies,
} from "../src/utils/authSession.js";

describe("resolveCookieSameSite", () => {
  it("defaults to strict when unset or blank", () => {
    expect(resolveCookieSameSite(undefined)).toBe("strict");
    expect(resolveCookieSameSite("")).toBe("strict");
    expect(resolveCookieSameSite("   ")).toBe("strict");
  });

  it("accepts strict, lax, and none case-insensitively", () => {
    expect(resolveCookieSameSite("Strict")).toBe("strict");
    expect(resolveCookieSameSite(" LAX ")).toBe("lax");
    expect(resolveCookieSameSite("None")).toBe("none");
  });

  it("rejects unsupported or non-string values", () => {
    for (const value of ["off", "true", "no", "none; Secure"]) {
      expect(() => resolveCookieSameSite(value)).toThrow(
        "Invalid COOKIE_SAME_SITE value"
      );
    }

    expect(() => resolveCookieSameSite(1)).toThrow(
      "Invalid COOKIE_SAME_SITE value"
    );
  });
});

describe("validateCookieSameSite", () => {
  it("returns the resolved value and throws for invalid settings", () => {
    expect(validateCookieSameSite(undefined)).toBe("strict");
    expect(validateCookieSameSite("none")).toBe("none");
    expect(() => validateCookieSameSite("invalid")).toThrow(
      "Invalid COOKIE_SAME_SITE value"
    );
  });
});

describe("auth cookie SameSite configuration", () => {
  it("applies COOKIE_SAME_SITE to set and cleared auth cookies", () => {
    const previous = process.env.COOKIE_SAME_SITE;
    process.env.COOKIE_SAME_SITE = "none";
    const setCookies = [];
    const clearedCookies = [];
    const res = {
      cookie: (...args) => setCookies.push(args),
      clearCookie: (...args) => clearedCookies.push(args),
    };

    try {
      setAuthCookies(res, {
        accessToken: "access",
        refreshToken: "refresh",
        refreshExpiresAt: new Date(),
      });
      clearAuthCookies(res);
    } finally {
      if (previous === undefined) {
        delete process.env.COOKIE_SAME_SITE;
      } else {
        process.env.COOKIE_SAME_SITE = previous;
      }
    }

    expect(setCookies).toHaveLength(2);
    expect(setCookies.every(([, , options]) => options.sameSite === "none")).toBe(
      true
    );
    expect(clearedCookies).toHaveLength(2);
    expect(clearedCookies.every(([, options]) => options.sameSite === "none")).toBe(
      true
    );
  });
});
