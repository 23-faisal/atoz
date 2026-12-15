import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  getAdminMetrics: vi.fn(),
}));

import { getAdminMetrics } from "@/api/admin";
import { useAdminMetrics } from "@/hooks/useAdminMetrics";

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

describe("useAdminMetrics", () => {
  it("returns the dashboard payload from the API", async () => {
    const payload = {
      success: true,
      metrics: {
        revenue: 2250,
        orderCount: 6,
        productCount: 4,
        userCount: 3,
        recentOrders: [{ _id: "order-1", totalPrice: 375 }],
      },
    };
    getAdminMetrics.mockResolvedValue(payload);

    const { result } = renderHook(() => useAdminMetrics(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminMetrics).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual(payload.metrics);
  });

  it("falls back to zero totals and no orders for a malformed response", async () => {
    getAdminMetrics.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useAdminMetrics(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      revenue: 0,
      orderCount: 0,
      productCount: 0,
      userCount: 0,
      recentOrders: [],
    });
  });

  it("coerces string totals to numbers", async () => {
    getAdminMetrics.mockResolvedValue({
      success: true,
      metrics: {
        revenue: "1200",
        orderCount: "2",
        productCount: "5",
        userCount: "1",
        recentOrders: "not-an-array",
      },
    });

    const { result } = renderHook(() => useAdminMetrics(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      revenue: 1200,
      orderCount: 2,
      productCount: 5,
      userCount: 1,
      recentOrders: [],
    });
  });
});
