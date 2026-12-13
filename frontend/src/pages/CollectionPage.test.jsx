import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useProducts", () => ({ useProducts: vi.fn() }));
vi.mock("@/components/Products/FilterSidebar", () => ({
  default: () => <div>Filter sidebar</div>,
}));
vi.mock("@/components/Products/SortOptions", () => ({
  default: () => <div>Sort options</div>,
}));

import CollectionPage from "@/pages/CollectionPage";
import { useProducts } from "@/hooks/useProducts";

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

beforeEach(() => {
  vi.clearAllMocks();
  useProducts.mockReturnValue(state());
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
