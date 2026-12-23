import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sidebarProps = vi.fn();

vi.mock("@/hooks/useProducts", () => ({
  useProducts: vi.fn(),
  useProductPage: vi.fn(),
  useProductFacets: vi.fn(),
}));
vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: () => ({ data: [] }),
  useAddToWishlist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromWishlist: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/components/Products/FilterSidebar", () => ({
  default: (props) => {
    sidebarProps(props);
    return <div>Filter sidebar</div>;
  },
}));
vi.mock("@/components/Products/SortOptions", () => ({
  default: () => <div>Sort options</div>,
}));

import CollectionPage from "@/pages/CollectionPage";
import {
  useProductFacets,
  useProductPage,
  useProducts,
} from "@/hooks/useProducts";

const LocationProbe = () => {
  const location = useLocation();

  return (
    <>
      <span data-testid="search">{location.search}</span>
      <span data-testid="pathname">{location.pathname}</span>
    </>
  );
};

const pageData = (overrides = {}) => ({
  products: [],
  page: 1,
  pageSize: 12,
  total: 0,
  totalPages: 0,
  ...overrides,
});

const state = (overrides = {}) => ({
  data: pageData(),
  isPending: false,
  isError: false,
  refetch: vi.fn(),
  ...overrides,
});

const renderCollection = (entry = "/collections/Summer") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/collections/:collection"
          element={
            <>
              <CollectionPage />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );

const product = {
  _id: "p1",
  name: "Summer Linen Shirt",
  price: 1200,
  images: [],
};

const facetsState = (overrides = {}) => ({
  data: null,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  useProducts.mockReturnValue(state());
  useProductPage.mockReturnValue(state());
  useProductFacets.mockReturnValue(facetsState());
});

describe("CollectionPage", () => {
  it("builds the product query from the route and URL params", () => {
    renderCollection("/collections/Summer?gender=women&sort=priceAsc");

    expect(useProductPage).toHaveBeenCalledWith({
      collection: "Summer",
      gender: "Women",
      sortBy: "priceAsc",
      pageSize: 12,
    });
  });

  it("passes facets for the same filters without paging or sorting", () => {
    const facets = {
      categories: [{ value: "Shirts", count: 2 }],
      genders: [],
      colors: [],
      sizes: [],
      brands: [],
    };
    useProductFacets.mockReturnValue(facetsState({ data: facets }));

    renderCollection(
      "/collections/Summer?gender=women&color=Red&sort=priceAsc&page=2"
    );

    expect(useProductFacets).toHaveBeenCalledWith({
      collection: "Summer",
      gender: "Women",
      color: "Red",
    });
    expect(sidebarProps).toHaveBeenLastCalledWith({ facets });
  });

  it("still renders when facets fail to load", () => {
    useProductPage.mockReturnValue(
      state({ data: pageData({ products: [product] }) })
    );
    useProductFacets.mockReturnValue(facetsState({ data: null }));

    renderCollection();

    expect(sidebarProps).toHaveBeenLastCalledWith({ facets: null });
    expect(screen.getByText("Summer Linen Shirt")).toBeInTheDocument();
  });

  it("renders fetched products in the grid", () => {
    useProductPage.mockReturnValue(
      state({ data: pageData({ products: [product] }) })
    );

    renderCollection();

    expect(screen.getByText("Summer Linen Shirt")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Summer Collection" })
    ).toBeInTheDocument();
  });

  it("shows the all-collection title and empty state", () => {
    renderCollection("/collections/all");

    expect(
      screen.getByRole("heading", { name: "All Collection" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("No products match these filters.")
    ).toBeInTheDocument();
    expect(useProductPage).toHaveBeenCalledWith({ pageSize: 12 });
  });

  it("shows a loading state", () => {
    useProductPage.mockReturnValue(state({ isPending: true }));

    renderCollection();

    expect(screen.getByRole("status")).toHaveTextContent("Loading products");
  });

  it("shows an error state and retries", () => {
    const refetch = vi.fn();
    useProductPage.mockReturnValue(state({ isError: true, refetch }));

    renderCollection();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load products"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("hides pagination when the results fit on one page", () => {
    useProductPage.mockReturnValue(
      state({
        data: pageData({
          products: [product],
          page: 1,
          total: 1,
          totalPages: 1,
        }),
      })
    );

    renderCollection();

    expect(
      screen.queryByRole("navigation", { name: "Product pagination" })
    ).toBeNull();
  });

  it("moves to the next page while staying on the same collection route", async () => {
    useProductPage.mockImplementation((filters = {}) =>
      state({
        data: pageData({
          products: [product],
          page: filters.page ?? 1,
          total: 25,
          totalPages: 3,
        }),
      })
    );

    renderCollection("/collections/Summer?gender=women&sort=priceAsc");

    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => {
      expect(useProductPage).toHaveBeenLastCalledWith({
        collection: "Summer",
        gender: "Women",
        sortBy: "priceAsc",
        page: 2,
        pageSize: 12,
      });
    });

    const search = new URLSearchParams(
      screen.getByTestId("search").textContent
    );
    expect(search.get("page")).toBe("2");
    expect(search.get("gender")).toBe("women");
    expect(search.get("sort")).toBe("priceAsc");
    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/collections/Summer"
    );
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
  });

  it("jumps to a numbered page and removes page 1 from the URL", async () => {
    useProductPage.mockImplementation((filters = {}) =>
      state({
        data: pageData({
          products: [product],
          page: filters.page ?? 1,
          total: 25,
          totalPages: 3,
        }),
      })
    );

    renderCollection("/collections/Summer");

    fireEvent.click(screen.getByRole("button", { name: "Page 3" }));

    await waitFor(() =>
      expect(useProductPage).toHaveBeenLastCalledWith({
        collection: "Summer",
        page: 3,
        pageSize: 12,
      })
    );
    expect(
      new URLSearchParams(screen.getByTestId("search").textContent).get("page")
    ).toBe("3");

    fireEvent.click(screen.getByRole("button", { name: "Page 1" }));

    await waitFor(() => {
      const search = new URLSearchParams(
        screen.getByTestId("search").textContent
      );

      expect(search.has("page")).toBe(false);
    });
    expect(useProductPage).toHaveBeenLastCalledWith({
      collection: "Summer",
      pageSize: 12,
    });
  });

  it("goes back from page 2 to the first page", async () => {
    useProductPage.mockImplementation((filters = {}) =>
      state({
        data: pageData({
          products: [product],
          page: filters.page ?? 1,
          total: 25,
          totalPages: 3,
        }),
      })
    );

    renderCollection("/collections/Summer?page=2");

    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));

    await waitFor(() =>
      expect(useProductPage).toHaveBeenLastCalledWith({
        collection: "Summer",
        pageSize: 12,
      })
    );
    expect(
      new URLSearchParams(screen.getByTestId("search").textContent).has("page")
    ).toBe(false);
  });
});
