import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/orders", () => ({
  cancelOrder: vi.fn(),
  refundOrder: vi.fn(),
  createOrder: vi.fn(),
  getMyOrders: vi.fn(),
  getOrder: vi.fn(),
  getAllOrders: vi.fn(),
  updateOrderStatus: vi.fn(),
}));

import {
  cancelOrder,
  createOrder,
  refundOrder,
  getAllOrders,
  getMyOrders,
  getOrder,
  updateOrderStatus,
} from "@/api/orders";
import {
  useAllOrders,
  useCancelOrder,
  useRefundOrder,
  useCreateOrder,
  useMyOrders,
  useOrder,
  useUpdateOrderStatus,
} from "@/hooks/useOrders";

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

describe("useMyOrders", () => {
  it("normalizes the order list", async () => {
    getMyOrders.mockResolvedValue({ orders: [{ _id: "o1" }] });

    const { result } = renderHook(() => useMyOrders(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getMyOrders).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual([{ _id: "o1" }]);
  });

  it("falls back to an empty list for a missing payload", async () => {
    getMyOrders.mockResolvedValue({});

    const { result } = renderHook(() => useMyOrders(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([]);
  });
});

describe("useOrder", () => {
  it("fetches a single order and unwraps it", async () => {
    getOrder.mockResolvedValue({ order: { _id: "o1", totalPrice: 500 } });

    const { result } = renderHook(() => useOrder("o1"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getOrder).toHaveBeenCalledWith("o1");
    expect(result.current.data).toEqual({ _id: "o1", totalPrice: 500 });
  });

  it("does not request an order without an id", () => {
    const { result } = renderHook(() => useOrder(undefined), {
      wrapper: createWrapper(),
    });

    expect(getOrder).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useCreateOrder", () => {
  it("posts the checkout payload", async () => {
    createOrder.mockResolvedValue({ order: { _id: "o1" } });
    const payload = {
      shippingAddress: { city: "Dhaka" },
      payment: { method: "cod" },
    };

    const { result } = renderHook(() => useCreateOrder(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync(payload);
    });

    expect(createOrder).toHaveBeenCalledWith(payload);
  });
});

describe("useAllOrders", () => {
  it("normalizes the admin order list", async () => {
    getAllOrders.mockResolvedValue({ orders: [{ _id: "o1" }] });

    const { result } = renderHook(() => useAllOrders(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAllOrders).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual([{ _id: "o1" }]);
  });
});

describe("useUpdateOrderStatus", () => {
  it("sends the order transition", async () => {
    updateOrderStatus.mockResolvedValue({
      order: { _id: "o1", status: "processing" },
    });

    const { result } = renderHook(() => useUpdateOrderStatus(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        orderId: "o1",
        status: "processing",
      });
    });

    expect(updateOrderStatus).toHaveBeenCalledWith("o1", "processing");
  });
});

describe("useCancelOrder", () => {
  it("cancels the order and refreshes the list", async () => {
    cancelOrder.mockResolvedValue({ order: { _id: "o1", status: "cancelled" } });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCancelOrder(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await act(async () => {
      await result.current.mutateAsync("o1");
    });

    expect(cancelOrder).toHaveBeenCalledWith("o1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["orders"] });
  });
});

describe("useRefundOrder", () => {
  it("records the refund and refreshes the admin list", async () => {
    refundOrder.mockResolvedValue({ order: { _id: "o1" } });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useRefundOrder(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await act(async () => {
      await result.current.mutateAsync("o1");
    });

    expect(refundOrder).toHaveBeenCalledWith("o1");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["orders", "admin", "all"],
    });
  });
});
