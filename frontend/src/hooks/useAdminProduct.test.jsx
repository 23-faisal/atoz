import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  createAdminProduct: vi.fn(),
  getAdminProduct: vi.fn(),
  updateAdminProduct: vi.fn(),
}));

import {
  createAdminProduct,
  getAdminProduct,
  updateAdminProduct,
} from "@/api/admin";
import {
  useAdminProduct,
  useCreateProduct,
  useUpdateProduct,
} from "@/hooks/useAdminProduct";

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

describe("useAdminProduct", () => {
  it("loads a product by id, including drafts", async () => {
    getAdminProduct.mockResolvedValue({
      success: true,
      product: { _id: "p1", name: "Draft Shirt", isPublished: false },
    });

    const { result } = renderHook(() => useAdminProduct("p1"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminProduct).toHaveBeenCalledWith("p1");
    expect(result.current.data).toEqual({
      _id: "p1",
      name: "Draft Shirt",
      isPublished: false,
    });
  });

  it("returns null when the response has no product", async () => {
    getAdminProduct.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useAdminProduct("p1"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toBeNull();
  });
});

describe("useCreateProduct", () => {
  it("sends a new product", async () => {
    createAdminProduct.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useCreateProduct(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        name: "New Shirt",
        price: 900,
      });
    });

    expect(createAdminProduct).toHaveBeenCalledWith({
      name: "New Shirt",
      price: 900,
    });
  });
});

describe("useUpdateProduct", () => {
  it("sends the edited product", async () => {
    updateAdminProduct.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useUpdateProduct(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        productId: "p1",
        product: { name: "Updated Shirt", price: 900 },
      });
    });

    expect(updateAdminProduct).toHaveBeenCalledWith("p1", {
      name: "Updated Shirt",
      price: 900,
    });
  });
});
