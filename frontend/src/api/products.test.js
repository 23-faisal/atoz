import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ api: { get: vi.fn() } }));

import { api } from "@/lib/api";
import {
  getBestSellers,
  getNewArrivals,
  getProductFacets,
  getProducts,
  getSimilarProducts,
  getSingleProduct,
} from "@/api/products";

beforeEach(() => {
  api.get.mockReset();
});

describe("product API", () => {
  it("lists products with query filters", () => {
    const filters = { gender: "Women", pageSize: 8 };

    getProducts(filters);

    expect(api.get).toHaveBeenCalledWith("/products/all-products", {
      query: filters,
    });
  });

  it("defaults the product list query to an empty object", () => {
    getProducts();

    expect(api.get).toHaveBeenCalledWith("/products/all-products", {
      query: {},
    });
  });

  it("requests facet counts with query filters", () => {
    const filters = { gender: "Women", color: "Red" };

    getProductFacets(filters);

    expect(api.get).toHaveBeenCalledWith("/products/facets", {
      query: filters,
    });
  });

  it("defaults the facet query to an empty object", () => {
    getProductFacets();

    expect(api.get).toHaveBeenCalledWith("/products/facets", {
      query: {},
    });
  });

  it("requests new arrivals", () => {
    getNewArrivals();

    expect(api.get).toHaveBeenCalledWith("/products/new-arrivals");
  });

  it("requests best sellers", () => {
    getBestSellers();

    expect(api.get).toHaveBeenCalledWith("/products/best-seller");
  });

  it("requests a single product", () => {
    getSingleProduct("abc123");

    expect(api.get).toHaveBeenCalledWith("/products/abc123");
  });

  it("requests similar products", () => {
    getSimilarProducts("abc123");

    expect(api.get).toHaveBeenCalledWith("/products/similar-product/abc123");
  });
});
