import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  createAdminCoupon: vi.fn(),
  deleteAdminCoupon: vi.fn(),
  getAdminCoupon: vi.fn(),
  getAdminCoupons: vi.fn(),
  updateAdminCoupon: vi.fn(),
}));

import { act } from "@testing-library/react";
import {
  createAdminCoupon,
  deleteAdminCoupon,
  getAdminCoupon,
  getAdminCoupons,
  updateAdminCoupon,
} from "@/api/admin";
import {
  useAdminCoupon,
  useAdminCoupons,
  useCreateCoupon,
  useDeleteCoupon,
  useUpdateCoupon,
} from "@/hooks/useAdminCoupons";

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useAdminCoupons", () => {
  it("requests filtered coupons and normalizes the response", async () => {
    getAdminCoupons.mockResolvedValue({
      success: true,
      coupons: [{ _id: "c1", code: "SAVE10" }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });

    const { result } = renderHook(
      () =>
        useAdminCoupons({
          page: 1,
          search: "SAVE",
          isActive: "true",
        }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminCoupons).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      search: "SAVE",
      isActive: "true",
    });
    expect(result.current.data).toEqual({
      coupons: [{ _id: "c1", code: "SAVE10" }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });
  });

  it("omits optional filters and falls back on malformed data", async () => {
    getAdminCoupons.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useAdminCoupons(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminCoupons).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      search: undefined,
      isActive: undefined,
    });
    expect(result.current.data).toEqual({
      coupons: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    });
  });
});

describe("useAdminCoupon", () => {
  it("loads one coupon by id", async () => {
    getAdminCoupon.mockResolvedValue({
      success: true,
      coupon: { _id: "c1", code: "SAVE10" },
    });

    const { result } = renderHook(() => useAdminCoupon("c1"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminCoupon).toHaveBeenCalledWith("c1");
    expect(result.current.data).toEqual({ _id: "c1", code: "SAVE10" });
  });

  it("does not fetch without an id", () => {
    const { result } = renderHook(() => useAdminCoupon(""), {
      wrapper: createWrapper(),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(getAdminCoupon).not.toHaveBeenCalled();
  });
});

describe("admin coupon mutations", () => {
  it("creates a coupon", async () => {
    createAdminCoupon.mockResolvedValue({ success: true });
    const coupon = { code: "SAVE10", discountType: "percentage", value: 10 };

    const { result } = renderHook(() => useCreateCoupon(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync(coupon);
    });

    expect(createAdminCoupon).toHaveBeenCalledWith(coupon);
  });

  it("updates a coupon", async () => {
    updateAdminCoupon.mockResolvedValue({ success: true });
    const coupon = { code: "SAVE20", isActive: false };

    const { result } = renderHook(() => useUpdateCoupon(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({ couponId: "c1", coupon });
    });

    expect(updateAdminCoupon).toHaveBeenCalledWith("c1", coupon);
  });

  it("deletes a coupon", async () => {
    deleteAdminCoupon.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useDeleteCoupon(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync("c1");
    });

    expect(deleteAdminCoupon).toHaveBeenCalledWith("c1");
  });
});
