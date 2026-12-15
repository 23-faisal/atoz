import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/wishlist", () => ({
  getWishlist: vi.fn(),
  addWishlistItem: vi.fn(),
  removeWishlistItem: vi.fn(),
}));

import {
  addWishlistItem,
  getWishlist,
  removeWishlistItem,
} from "@/api/wishlist";
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlist,
} from "@/hooks/useWishlist";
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

describe("useWishlist", () => {
  it("normalizes the saved product list", async () => {
    getWishlist.mockResolvedValue({ products: [{ _id: "p1" }] });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useWishlist(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getWishlist).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual([{ _id: "p1" }]);
  });

  it("falls back to an empty list for a malformed payload", async () => {
    getWishlist.mockResolvedValue({ success: true });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useWishlist(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([]);
  });

  it("stays disabled for guests", () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useWishlist({ enabled: false }), {
      wrapper,
    });

    expect(getWishlist).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useAddToWishlist", () => {
  it("saves a product and refreshes the wishlist", async () => {
    addWishlistItem.mockResolvedValue({ success: true });
    const { client, wrapper } = createWrapper();
    const invalidate = vi
      .spyOn(client, "invalidateQueries")
      .mockResolvedValue();
    const { result } = renderHook(() => useAddToWishlist(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("p1");
    });

    expect(addWishlistItem).toHaveBeenCalledWith("p1");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.wishlist.root,
    });
  });
});

describe("useRemoveFromWishlist", () => {
  it("removes a product and refreshes the wishlist", async () => {
    removeWishlistItem.mockResolvedValue({ success: true });
    const { client, wrapper } = createWrapper();
    const invalidate = vi
      .spyOn(client, "invalidateQueries")
      .mockResolvedValue();
    const { result } = renderHook(() => useRemoveFromWishlist(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("p1");
    });

    expect(removeWishlistItem).toHaveBeenCalledWith("p1");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.wishlist.root,
    });
  });
});
