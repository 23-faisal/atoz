import { describe, expect, it } from "vitest";
import {
  buildFacetQuery,
  buildProductQuery,
  DEFAULT_PAGE_SIZE,
} from "@/lib/productQuery";

const params = (search = "") => new URLSearchParams(search);

describe("buildProductQuery", () => {
  it("returns only safe pagination defaults for an empty URL", () => {
    expect(buildProductQuery("all", params())).toEqual({
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it("passes a named collection through", () => {
    expect(buildProductQuery("Summer", params())).toEqual({
      collection: "Summer",
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it('treats "all" (any case) as no collection filter', () => {
    expect(buildProductQuery("ALL", params())).not.toHaveProperty("collection");
    expect(buildProductQuery(undefined, params())).not.toHaveProperty(
      "collection"
    );
  });

  it("maps URL filters onto backend query names", () => {
    const query = buildProductQuery(
      "Winter",
      params(
        "category=Outerwear&color=Black&size=S,M&material=Wool&brand=AtoZ&search=coat"
      )
    );

    expect(query).toEqual({
      collection: "Winter",
      category: "Outerwear",
      color: "Black",
      size: "S,M",
      material: "Wool",
      brand: "AtoZ",
      search: "coat",
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it("normalizes the gender value to the backend enum", () => {
    expect(buildProductQuery("all", params("gender=women")).gender).toBe(
      "Women"
    );
    expect(buildProductQuery("all", params("gender=men")).gender).toBe("Men");
    expect(buildProductQuery("all", params("gender=Unisex")).gender).toBe(
      "Unisex"
    );
  });

  it("maps the sort param to sortBy and drops unknown values", () => {
    expect(buildProductQuery("all", params("sort=priceAsc")).sortBy).toBe(
      "priceAsc"
    );
    expect(buildProductQuery("all", params("sort=priceDesc")).sortBy).toBe(
      "priceDesc"
    );
    expect(buildProductQuery("all", params("sort=popularity")).sortBy).toBe(
      "popularity"
    );
    expect(buildProductQuery("all", params("sort=default"))).not.toHaveProperty(
      "sortBy"
    );
    expect(buildProductQuery("all", params("sort=dropTables"))).not.toHaveProperty(
      "sortBy"
    );
  });

  it("forwards valid price bounds and ignores invalid ones", () => {
    const query = buildProductQuery("all", params("minPrice=500&maxPrice=2000"));

    expect(query.minPrice).toBe(500);
    expect(query.maxPrice).toBe(2000);

    const invalid = buildProductQuery(
      "all",
      params("minPrice=abc&maxPrice=Infinity")
    );

    expect(invalid).not.toHaveProperty("minPrice");
    expect(invalid).not.toHaveProperty("maxPrice");
  });

  it("forwards a page greater than one", () => {
    expect(buildProductQuery("all", params("page=3")).page).toBe(3);
    expect(buildProductQuery("all", params("page=1"))).not.toHaveProperty(
      "page"
    );
    expect(buildProductQuery("all", params("page=abc"))).not.toHaveProperty(
      "page"
    );
  });
});

describe("buildFacetQuery", () => {
  it("drops list-only options while keeping catalogue filters", () => {
    const query = buildProductQuery(
      "Summer",
      params("gender=women&color=Red&sort=priceAsc&page=2")
    );

    expect(buildFacetQuery(query)).toEqual({
      collection: "Summer",
      gender: "Women",
      color: "Red",
    });
  });

  it("keeps query defaults without paging or sorting", () => {
    expect(buildFacetQuery({ page: 2, pageSize: 12, sortBy: "priceDesc" })).toEqual(
      {}
    );
    expect(buildFacetQuery()).toEqual({});
  });

  it("does not mutate the source query", () => {
    const query = { collection: "Summer", page: 2, sortBy: "priceAsc" };

    buildFacetQuery(query);

    expect(query).toEqual({
      collection: "Summer",
      page: 2,
      sortBy: "priceAsc",
    });
  });
});
