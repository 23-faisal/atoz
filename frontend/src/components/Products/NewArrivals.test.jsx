import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useProducts", () => ({ useNewArrivals: vi.fn() }));
vi.mock("@/components/Common/Slider", () => ({
  default: ({ newArrivals }) => (
    <div>Slider with {newArrivals.length} products</div>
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

  it("renders the slider with fetched products", () => {
    useNewArrivals.mockReturnValue(
      state({ data: [{ _id: "n1" }, { _id: "n2" }] })
    );

    render(<NewArrivals />);

    expect(screen.getByText("Slider with 2 products")).toBeInTheDocument();
  });
});
