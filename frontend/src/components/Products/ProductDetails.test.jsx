import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useProducts", () => ({
  useProduct: vi.fn(),
  useSimilarProducts: vi.fn(),
}));

import ProductDetails from "@/components/Products/ProductDetails";
import { useProduct, useSimilarProducts } from "@/hooks/useProducts";

const product = {
  _id: "p1",
  name: "Summer Linen Shirt",
  description: "Lightweight shirt for warm days.",
  price: 1200,
  countInStock: 10,
  brand: "AtoZ",
  material: "Linen",
  colors: ["Red", "White"],
  sizes: ["S", "M"],
  images: [
    { url: "https://example.com/front.jpg", altText: "main" },
    { url: "https://example.com/back.jpg", altText: "second" },
  ],
};

const productState = (overrides = {}) => ({
  data: product,
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

const renderDetails = () =>
  render(
    <MemoryRouter initialEntries={["/product/p1"]}>
      <Routes>
        <Route path="/product/:productId" element={<ProductDetails />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  useProduct.mockReturnValue(productState());
  useSimilarProducts.mockReturnValue({ data: [] });
});

describe("ProductDetails", () => {
  it("renders the fetched product", () => {
    renderDetails();

    expect(
      screen.getByRole("heading", { name: "Summer Linen Shirt" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Lightweight shirt for warm days.")
    ).toBeInTheDocument();
    expect(screen.getByText("AtoZ")).toBeInTheDocument();
    expect(screen.getByText("Linen")).toBeInTheDocument();
    expect(screen.getByText("$ 1200")).toBeInTheDocument();
    expect(useProduct).toHaveBeenCalledWith("p1");
  });

  it("shows a struck-through original price when discounted", () => {
    useProduct.mockReturnValue(
      productState({ data: { ...product, discountPrice: 900 } })
    );

    renderDetails();

    expect(screen.getByText("$ 1200")).toHaveClass("line-through");
    expect(screen.getByText("$ 900")).toBeInTheDocument();
  });

  it("switches the main image when a thumbnail is clicked", () => {
    renderDetails();

    expect(screen.getByTestId("product-main-image")).toHaveAttribute(
      "src",
      "https://example.com/front.jpg"
    );

    fireEvent.click(screen.getByAltText("second"));

    expect(screen.getByTestId("product-main-image")).toHaveAttribute(
      "src",
      "https://example.com/back.jpg"
    );
  });

  it("selects a color and size", () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Select color Red" }));
    fireEvent.click(screen.getByRole("button", { name: "Select size M" }));

    expect(
      screen.getByRole("button", { name: "Select color Red" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "Select size M" })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a loading state", () => {
    useProduct.mockReturnValue(productState({ data: undefined, isPending: true }));

    renderDetails();

    expect(screen.getByRole("status")).toHaveTextContent("Loading product");
  });

  it("shows a not-found state for a 404", () => {
    useProduct.mockReturnValue(
      productState({
        data: undefined,
        isError: true,
        error: { status: 404 },
      })
    );

    renderDetails();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sorry, no product available"
    );
    expect(
      screen.queryByRole("button", { name: "Try again" })
    ).not.toBeInTheDocument();
  });

  it("shows a retryable error for other failures", () => {
    const refetch = vi.fn();
    useProduct.mockReturnValue(
      productState({
        data: undefined,
        isError: true,
        error: { status: 500 },
        refetch,
      })
    );

    renderDetails();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to load this product right now."
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("renders API-driven similar products", () => {
    useSimilarProducts.mockReturnValue({
      data: [{ ...product, _id: "p2", name: "Winter Wool Coat" }],
    });

    renderDetails();

    expect(
      screen.getByRole("heading", { name: "You may also like" })
    ).toBeInTheDocument();
    expect(screen.getByText("Winter Wool Coat")).toBeInTheDocument();
    expect(useSimilarProducts).toHaveBeenCalledWith("p1");
  });

  it("falls back when there are no similar products", () => {
    renderDetails();

    expect(
      screen.getByText("No similar products available")
    ).toBeInTheDocument();
  });
});
