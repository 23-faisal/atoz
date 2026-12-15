import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/products", () => ({
  getProductReviews: vi.fn(),
  saveProductReview: vi.fn(),
  deleteProductReview: vi.fn(),
}));

import {
  deleteProductReview,
  getProductReviews,
  saveProductReview,
} from "@/api/products";
import {
  useDeleteReview,
  useProductReviews,
  useSaveReview,
} from "@/hooks/useReviews";
import { queryKeys } from "@/lib/queryClient";

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return {
    client,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useProductReviews", () => {
  it("normalizes the review list", async () => {
    getProductReviews.mockResolvedValue({
      reviews: [{ _id: "r1", rating: 5 }],
      total: 1,
    });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useProductReviews("p1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getProductReviews).toHaveBeenCalledWith("p1");
    expect(result.current.data).toEqual([{ _id: "r1", rating: 5 }]);
  });

  it("falls back to an empty list for a malformed payload", async () => {
    getProductReviews.mockResolvedValue({ success: true });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useProductReviews("p1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([]);
  });

  it("does not request reviews without a product id", () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useProductReviews(undefined), {
      wrapper,
    });

    expect(getProductReviews).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useSaveReview", () => {
  it("posts the review and refreshes the related caches", async () => {
    saveProductReview.mockResolvedValue({ success: true });
    const { client, wrapper } = createWrapper();
    const invalidate = vi
      .spyOn(client, "invalidateQueries")
      .mockResolvedValue();
    const { result } = renderHook(() => useSaveReview("p1"), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ rating: 5, comment: "Great" });
    });

    expect(saveProductReview).toHaveBeenCalledWith("p1", {
      rating: 5,
      comment: "Great",
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.products.reviews("p1"),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.products.detail("p1"),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.products.listsRoot,
    });
  });
});

describe("useDeleteReview", () => {
  it("deletes the caller's review and refreshes the related caches", async () => {
    deleteProductReview.mockResolvedValue({ success: true });
    const { client, wrapper } = createWrapper();
    const invalidate = vi
      .spyOn(client, "invalidateQueries")
      .mockResolvedValue();
    const { result } = renderHook(() => useDeleteReview("p1"), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(deleteProductReview).toHaveBeenCalledWith("p1");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.products.reviews("p1"),
    });
  });
});
