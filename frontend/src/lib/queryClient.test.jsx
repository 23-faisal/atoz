import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import {
  createQueryClient,
  queryKeys,
  shouldRetry,
} from "@/lib/queryClient";

describe("createQueryClient", () => {
  it("applies the documented defaults", () => {
    const client = createQueryClient();
    const queries = client.getDefaultOptions().queries;
    const mutations = client.getDefaultOptions().mutations;

    expect(queries.staleTime).toBe(60_000);
    expect(queries.gcTime).toBe(5 * 60_000);
    expect(queries.refetchOnWindowFocus).toBe(false);
    expect(queries.retry).toBe(shouldRetry);
    expect(mutations.retry).toBe(false);
  });
});

describe("shouldRetry", () => {
  it("does not retry client errors", () => {
    const error = new ApiError("Validation failed", { status: 400 });

    expect(shouldRetry(0, error)).toBe(false);
    expect(shouldRetry(0, new ApiError("Not found", { status: 404 }))).toBe(
      false
    );
  });

  it("retries network and server errors twice", () => {
    expect(shouldRetry(0, new ApiError("Network request failed", { status: 0 }))).toBe(true);
    expect(shouldRetry(1, new ApiError("Server error", { status: 500 }))).toBe(true);
    expect(shouldRetry(2, new ApiError("Server error", { status: 500 }))).toBe(false);
  });

  it("retries plain errors until the limit", () => {
    expect(shouldRetry(0, new Error("boom"))).toBe(true);
    expect(shouldRetry(2, new Error("boom"))).toBe(false);
  });
});

describe("queryKeys", () => {
  it("keeps list filters in the cache key", () => {
    expect(queryKeys.products.all({ category: "Men" })).toEqual([
      "products",
      "list",
      { category: "Men" },
    ]);
    expect(queryKeys.products.all()).toEqual(["products", "list", {}]);
    expect(queryKeys.products.facets({ gender: "Men" })).toEqual([
      "products",
      "facets",
      { gender: "Men" },
    ]);
    expect(queryKeys.products.facets()).toEqual(["products", "facets", {}]);
  });

  it("includes resource ids in detail keys", () => {
    expect(queryKeys.products.detail("abc")).toEqual([
      "products",
      "detail",
      "abc",
    ]);
    expect(queryKeys.orders.detail("123")).toEqual(["orders", "123"]);
  });
});

describe("QueryClientProvider", () => {
  const Probe = () => {
    const { data, isPending } = useQuery({
      queryKey: ["probe"],
      queryFn: async () => "ready",
    });

    if (isPending) {
      return <p>loading</p>;
    }

    return <p>{data}</p>;
  };

  it("provides query data to descendants", async () => {
    const client = createQueryClient();

    render(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>
    );

    expect(await screen.findByText("ready")).toBeInTheDocument();
  });
});
