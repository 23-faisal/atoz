import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/products", () => ({
  getProducts: vi.fn(),
  getProductFacets: vi.fn(),
  getNewArrivals: vi.fn(),
  getBestSellers: vi.fn(),
}));

import {
  getBestSellers,
  getNewArrivals,
  getProductFacets,
  getProducts,
} from "@/api/products";
import {
  useBestSellers,
  useNewArrivals,
  useProductFacets,
  useProductPage,
  useProducts,
} from "@/hooks/useProducts";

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

describe("useProducts", () => {
  it("normalizes the filtered product list", async () => {
    getProducts.mockResolvedValue({ products: [{ _id: "p1" }] });

    const { result } = renderHook(
      () => useProducts({ gender: "Women", pageSize: 8 }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([{ _id: "p1" }]);
    expect(getProducts).toHaveBeenCalledWith({ gender: "Women", pageSize: 8 });
  });

  it("passes featured filters through to the product API", async () => {
    getProducts.mockResolvedValue({ products: [{ _id: "f1" }] });

    const { result } = renderHook(
      () => useProducts({ featured: true, pageSize: 8 }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getProducts).toHaveBeenCalledWith({ featured: true, pageSize: 8 });
  });

  it("falls back to an empty array for a malformed response", async () => {
    getProducts.mockResolvedValue({});

    const { result } = renderHook(() => useProducts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([]);
  });
});

describe("useProductPage", () => {
  it("returns products with normalized pagination metadata", async () => {
    getProducts.mockResolvedValue({
      products: [{ _id: "p1" }],
      page: 2,
      pageSize: 12,
      total: 25,
      totalPages: 3,
    });

    const { result } = renderHook(
      () => useProductPage({ page: 2, pageSize: 12 }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      products: [{ _id: "p1" }],
      page: 2,
      pageSize: 12,
      total: 25,
      totalPages: 3,
    });
    expect(getProducts).toHaveBeenCalledWith({ page: 2, pageSize: 12 });
  });

  it("falls back to safe pagination defaults for malformed responses", async () => {
    getProducts.mockResolvedValue({ products: "not-an-array" });

    const { result } = renderHook(() => useProductPage(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      products: [],
      page: 1,
      pageSize: 0,
      total: 0,
      totalPages: 0,
    });
  });

  it("keeps the previous page visible while the next page loads", async () => {
    getProducts.mockResolvedValueOnce({
      products: [{ _id: "p1" }],
      page: 1,
      pageSize: 12,
      total: 25,
      totalPages: 3,
    });

    const { result, rerender } = renderHook(
      ({ filters }) => useProductPage(filters),
      {
        initialProps: { filters: { page: 1, pageSize: 12 } },
        wrapper: createWrapper(),
      }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data.page).toBe(1);

    getProducts.mockImplementationOnce(() => new Promise(() => {}));
    rerender({ filters: { page: 2, pageSize: 12 } });

    await waitFor(() => expect(result.current.isFetching).toBe(true));
    expect(result.current.isPending).toBe(false);
    expect(result.current.data.products).toEqual([{ _id: "p1" }]);
    expect(result.current.data.page).toBe(1);
  });
});

describe("useProductFacets", () => {
  it("returns the facets object for the applied filters", async () => {
    const facets = { categories: [{ value: "Shirts", count: 2 }] };
    getProductFacets.mockResolvedValue({ facets });

    const { result } = renderHook(
      () => useProductFacets({ gender: "Men" }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(facets);
    expect(getProductFacets).toHaveBeenCalledWith({ gender: "Men" });
  });

  it("returns null when the response is missing facets", async () => {
    getProductFacets.mockResolvedValue({});

    const { result } = renderHook(() => useProductFacets(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toBeNull();
  });
});

describe("useNewArrivals", () => {
  it("returns the new arrivals array", async () => {
    getNewArrivals.mockResolvedValue({ newArrivals: [{ _id: "n1" }] });

    const { result } = renderHook(() => useNewArrivals(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([{ _id: "n1" }]);
  });
});

describe("useBestSellers", () => {
  it("returns the best seller array", async () => {
    getBestSellers.mockResolvedValue({
      bestSellerProduct: [{ _id: "b1" }],
    });

    const { result } = renderHook(() => useBestSellers(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([{ _id: "b1" }]);
  });
});
