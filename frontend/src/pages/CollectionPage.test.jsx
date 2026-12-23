import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sidebarProps = vi.fn();

vi.mock("@/hooks/useProducts", () => ({
  useProducts: vi.fn(),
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
import { useProductFacets, useProducts } from "@/hooks/useProducts";

const state = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  refetch: vi.fn(),
  ...overrides,
});

const renderCollection = (entry = "/collections/Summer") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/collections/:collection" element={<CollectionPage />} />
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
  useProductFacets.mockReturnValue(facetsState());
});

describe("CollectionPage", () => {
  it("builds the product query from the route and URL params", () => {
    renderCollection("/collections/Summer?gender=women&sort=priceAsc");

    expect(useProducts).toHaveBeenCalledWith({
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
    useProducts.mockReturnValue(state({ data: [product] }));
    useProductFacets.mockReturnValue(facetsState({ data: null }));

    renderCollection();

    expect(sidebarProps).toHaveBeenLastCalledWith({ facets: null });
    expect(screen.getByText("Summer Linen Shirt")).toBeInTheDocument();
  });

  it("renders fetched products in the grid", () => {
    useProducts.mockReturnValue(state({ data: [product] }));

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
    expect(useProducts).toHaveBeenCalledWith({ pageSize: 12 });
  });

  it("shows a loading state", () => {
    useProducts.mockReturnValue(state({ isPending: true }));

    renderCollection();

    expect(screen.getByRole("status")).toHaveTextContent("Loading products");
  });

  it("shows an error state and retries", () => {
    const refetch = vi.fn();
    useProducts.mockReturnValue(state({ isError: true, refetch }));

    renderCollection();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load products"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
