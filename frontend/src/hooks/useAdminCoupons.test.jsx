import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  getAdminCoupons: vi.fn(),
}));

import { getAdminCoupons } from "@/api/admin";
import { useAdminCoupons } from "@/hooks/useAdminCoupons";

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
