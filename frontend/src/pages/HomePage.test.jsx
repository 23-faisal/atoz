import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useProducts", () => ({
  useProducts: vi.fn(),
  useBestSellers: vi.fn(),
}));
vi.mock("@/components/Products/NewArrivals", () => ({
  default: () => <div>New arrivals section</div>,
}));
vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: () => ({ data: [] }),
  useAddToWishlist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromWishlist: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import HomePage from "@/pages/HomePage";
import { useBestSellers, useProducts } from "@/hooks/useProducts";

const state = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  ...overrides,
});

const mockProductQueries = ({
  women = state(),
  featured = state(),
} = {}) => {
  useProducts.mockImplementation((filters = {}) =>
    filters.featured ? featured : women
  );
};

const renderHome = () =>
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  mockProductQueries();
  useBestSellers.mockReturnValue(state());
});

describe("HomePage product reads", () => {
  it("requests women's, featured, and best seller products", () => {
    mockProductQueries({
      women: state({
        data: [
          {
            _id: "w1",
            name: "Women's Summer Tee",
            price: 100,
            images: [],
          },
        ],
      }),
      featured: state({
        data: [
          {
            _id: "f1",
            name: "Featured Jacket",
            price: 300,
            images: [],
          },
        ],
      }),
    });
    useBestSellers.mockReturnValue(
      state({
        data: [{ _id: "b1", name: "Best Selling Shirt", price: 200, images: [] }],
      })
    );

    renderHome();

    expect(useProducts).toHaveBeenCalledWith({ gender: "Women", pageSize: 9 });
    expect(useProducts).toHaveBeenCalledWith({ featured: true, pageSize: 9 });
    expect(screen.getByText("Featured Jacket")).toBeInTheDocument();
    expect(screen.getByText("Best Selling Shirt")).toBeInTheDocument();
    expect(screen.getByText("Women's Summer Tee")).toBeInTheDocument();
  });

  it("shows each section heading with a subheading and matching margins", () => {
    renderHome();

    for (const heading of [
      "Featured Products",
      "Best Seller",
      "Top Wears for Women",
    ]) {
      const headingElement = screen.getByRole("heading", { name: heading });
      const section = headingElement.closest("section");
      const subheading = section.querySelector("p");

      expect(section).toHaveClass("container", "mx-auto", "px-4");
      expect(subheading).toBeInTheDocument();
      expect(subheading.textContent.length).toBeGreaterThan(20);
    }
  });

  it("shows at most nine products per home section", () => {
    const products = (prefix) =>
      Array.from({ length: 12 }, (_, index) => ({
        _id: `${prefix}-${index}`,
        name: `${prefix} Product ${index}`,
        price: 100 + index,
        countInStock: 5,
        sizes: ["M"],
        colors: ["Red"],
        images: [],
      }));

    mockProductQueries({
      women: state({ data: products("Women") }),
      featured: state({ data: products("Featured") }),
    });
    useBestSellers.mockReturnValue(state({ data: products("Best") }));

    renderHome();

    expect(screen.getByText("Featured Product 8")).toBeInTheDocument();
    expect(screen.queryByText("Featured Product 9")).not.toBeInTheDocument();
    expect(screen.getByText("Best Product 8")).toBeInTheDocument();
    expect(screen.queryByText("Best Product 9")).not.toBeInTheDocument();
    expect(screen.getByText("Women Product 8")).toBeInTheDocument();
    expect(screen.queryByText("Women Product 9")).not.toBeInTheDocument();
  });

  it("shows loading states for all sections", () => {
    mockProductQueries({
      women: state({ isPending: true }),
      featured: state({ isPending: true }),
    });
    useBestSellers.mockReturnValue(state({ isPending: true }));

    renderHome();

    expect(screen.getByText(/Loading best sellers/)).toBeInTheDocument();
    expect(screen.getByText(/Loading featured products/)).toBeInTheDocument();
    expect(screen.getByText(/Loading women's products/)).toBeInTheDocument();
  });

  it("shows error states for all sections", () => {
    mockProductQueries({
      women: state({ isError: true }),
      featured: state({ isError: true }),
    });
    useBestSellers.mockReturnValue(state({ isError: true }));

    renderHome();

    expect(screen.getByText(/Unable to load best sellers/)).toBeInTheDocument();
    expect(
      screen.getByText(/Unable to load featured products/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Unable to load women's products/)
    ).toBeInTheDocument();
  });

  it("shows empty states for all sections", () => {
    renderHome();

    expect(screen.getByText(/No best sellers yet/)).toBeInTheDocument();
    expect(screen.getByText(/No featured products yet/)).toBeInTheDocument();
    expect(screen.getByText(/No products to show yet/)).toBeInTheDocument();
  });
});
