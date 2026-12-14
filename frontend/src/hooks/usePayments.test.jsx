import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/payments", () => ({
  createPaymentSession: vi.fn(),
}));

import { createPaymentSession } from "@/api/payments";
import { useCreatePaymentSession } from "@/hooks/usePayments";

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

describe("useCreatePaymentSession", () => {
  it("starts a session with the order id", async () => {
    createPaymentSession.mockResolvedValue({
      payment: { gatewayUrl: "https://sandbox.sslcommerz.com/EasyCheckOut/x" },
    });

    const { result } = renderHook(() => useCreatePaymentSession(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync("order-1");
    });

    expect(createPaymentSession).toHaveBeenCalledWith("order-1");
  });
});
