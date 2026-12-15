import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/coupons", () => ({
  validateCoupon: vi.fn(),
}));

import { validateCoupon } from "@/api/coupons";
import { useValidateCoupon } from "@/hooks/useCoupons";

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useValidateCoupon", () => {
  it("sends the code and resolves with the server totals", async () => {
    const payload = {
      success: true,
      coupon: { code: "SAVE10" },
      itemsPrice: 2000,
      discountAmount: 200,
      totalPrice: 1800,
    };
    validateCoupon.mockResolvedValue(payload);

    const { result } = renderHook(() => useValidateCoupon(), {
      wrapper: createWrapper(),
    });

    let response;

    await act(async () => {
      response = await result.current.mutateAsync("SAVE10");
    });

    expect(validateCoupon).toHaveBeenCalledWith("SAVE10");
    expect(response).toEqual(payload);
  });

  it("surfaces a rejected coupon", async () => {
    validateCoupon.mockRejectedValue(new Error("Invalid coupon code"));

    const { result } = renderHook(() => useValidateCoupon(), {
      wrapper: createWrapper(),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync("NOPE");
      })
    ).rejects.toThrow("Invalid coupon code");
  });
});
