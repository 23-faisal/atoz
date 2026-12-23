import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useProducts", () => ({ useNewArrivals: vi.fn() }));
vi.mock("@/components/Products/ProductGrid", () => ({
  default: ({ products }) => (
    <div>Grid with {products.length} products</div>
  ),
}));

import NewArrivals from "@/components/Products/NewArrivals";
import { useNewArrivals } from "@/hooks/useProducts";

const state = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("NewArrivals", () => {
  it("shows a loading state", () => {
    useNewArrivals.mockReturnValue(state({ isPending: true }));

    render(<NewArrivals />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading new arrivals"
    );
  });

  it("shows an error state", () => {
    useNewArrivals.mockReturnValue(state({ isError: true }));

    render(<NewArrivals />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load new arrivals"
    );
  });

  it("shows an empty state", () => {
    useNewArrivals.mockReturnValue(state());

    render(<NewArrivals />);

    expect(screen.getByText(/No new arrivals yet/)).toBeInTheDocument();
  });

  it("renders a grid with up to nine fetched products and a subheading", () => {
    useNewArrivals.mockReturnValue(
      state({
        data: Array.from({ length: 12 }, (_, index) => ({
          _id: `n${index}`,
        })),
      })
    );

    const { container } = render(<NewArrivals />);

    expect(screen.getByText("Grid with 9 products")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Newest Arrivals" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Discover the latest styles straight off the runway/)
    ).toBeInTheDocument();
    expect(container.querySelector("section")).toHaveClass(
      "container",
      "mx-auto",
      "px-4"
    );
  });
});
