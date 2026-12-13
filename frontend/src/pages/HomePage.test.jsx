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

import HomePage from "@/pages/HomePage";
import { useBestSellers, useProducts } from "@/hooks/useProducts";

const state = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  ...overrides,
});

const renderHome = () =>
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  useProducts.mockReturnValue(state());
  useBestSellers.mockReturnValue(state());
});

describe("HomePage product reads", () => {
  it("requests women's products and renders best sellers", () => {
    useProducts.mockReturnValue(
      state({
        data: [
          {
            _id: "w1",
            name: "Women's Summer Tee",
            price: 100,
            images: [],
          },
        ],
      })
    );
    useBestSellers.mockReturnValue(
      state({
        data: [{ _id: "b1", name: "Best Selling Shirt", price: 200, images: [] }],
      })
    );

    renderHome();

    expect(useProducts).toHaveBeenCalledWith({ gender: "Women", pageSize: 8 });
    expect(screen.getByText("Best Selling Shirt")).toBeInTheDocument();
    expect(screen.getByText("Women's Summer Tee")).toBeInTheDocument();
  });

  it("shows loading states for both sections", () => {
    useProducts.mockReturnValue(state({ isPending: true }));
    useBestSellers.mockReturnValue(state({ isPending: true }));

    renderHome();

    expect(screen.getByText(/Loading best sellers/)).toBeInTheDocument();
    expect(screen.getByText(/Loading women's products/)).toBeInTheDocument();
  });

  it("shows error states for both sections", () => {
    useProducts.mockReturnValue(state({ isError: true }));
    useBestSellers.mockReturnValue(state({ isError: true }));

    renderHome();

    expect(screen.getByText(/Unable to load best sellers/)).toBeInTheDocument();
    expect(
      screen.getByText(/Unable to load women's products/)
    ).toBeInTheDocument();
  });

  it("shows empty states for both sections", () => {
    renderHome();

    expect(screen.getByText(/No best sellers yet/)).toBeInTheDocument();
    expect(screen.getByText(/No products to show yet/)).toBeInTheDocument();
  });
});
