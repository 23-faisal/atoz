import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  getAdminProducts: vi.fn(),
  deleteAdminProduct: vi.fn(),
  updateAdminProductStatus: vi.fn(),
}));

import {
  deleteAdminProduct,
  getAdminProducts,
  updateAdminProductStatus,
} from "@/api/admin";
import {
  useAdminProducts,
  useDeleteProduct,
  useUpdateProductStatus,
} from "@/hooks/useAdminProducts";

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

describe("useAdminProducts", () => {
  it("requests filtered products and normalizes the response", async () => {
    getAdminProducts.mockResolvedValue({
      success: true,
      products: [{ _id: "p1", name: "Shirt" }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });

    const { result } = renderHook(
      () =>
        useAdminProducts({
          page: 1,
          search: "shirt",
          isPublished: "false",
        }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminProducts).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      search: "shirt",
      isPublished: "false",
    });
    expect(result.current.data).toEqual({
      products: [{ _id: "p1", name: "Shirt" }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });
  });

  it("omits the publish filter when every status is requested", async () => {
    getAdminProducts.mockResolvedValue({
      success: true,
      products: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    });

    const { result } = renderHook(() => useAdminProducts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminProducts).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      search: undefined,
      isPublished: undefined,
    });
  });
});

describe("useDeleteProduct", () => {
  it("deletes the product", async () => {
    deleteAdminProduct.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useDeleteProduct(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync("p1");
    });

    expect(deleteAdminProduct).toHaveBeenCalledWith("p1");
  });
});

describe("useUpdateProductStatus", () => {
  it("publishes or unpublishes the product", async () => {
    updateAdminProductStatus.mockResolvedValue({
      success: true,
      product: { _id: "p1", isPublished: true },
    });

    const { result } = renderHook(() => useUpdateProductStatus(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        productId: "p1",
        isPublished: true,
      });
    });

    expect(updateAdminProductStatus).toHaveBeenCalledWith("p1", true);
  });
});
