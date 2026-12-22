import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/formatPrice";

describe("formatPrice", () => {
  it("formats numbers with a currency prefix and thousands separators", () => {
    expect(formatPrice(2500)).toBe("$ 2,500");
    expect(formatPrice(900)).toBe("$ 900");
  });

  it("handles string values and missing values", () => {
    expect(formatPrice("1200")).toBe("$ 1,200");
    expect(formatPrice(null)).toBe("$ 0");
    expect(formatPrice(undefined)).toBe("$ 0");
  });
});
