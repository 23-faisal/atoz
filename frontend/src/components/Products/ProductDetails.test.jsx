import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useProducts", () => ({
  useProduct: vi.fn(),
  useSimilarProducts: vi.fn(),
}));
vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: vi.fn(),
  useAddToWishlist: vi.fn(),
  useRemoveFromWishlist: vi.fn(),
}));
vi.mock("@/hooks/useReviews", () => ({
  useProductReviews: vi.fn(),
  useSaveReview: vi.fn(),
  useDeleteReview: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import ProductDetails from "@/components/Products/ProductDetails";
import { useProduct, useSimilarProducts } from "@/hooks/useProducts";
import {
  useDeleteReview,
  useProductReviews,
  useSaveReview,
} from "@/hooks/useReviews";
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlist,
} from "@/hooks/useWishlist";
import useCartStore from "@/store/cartStore";
import { toast } from "sonner";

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
  useProductReviews.mockReturnValue({
    data: [],
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  });
  useSaveReview.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
  useDeleteReview.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
  useWishlist.mockReturnValue({ data: [], isPending: false, isError: false });
  useAddToWishlist.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
  useRemoveFromWishlist.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  });
  useCartStore.setState({
    addItem: vi.fn().mockResolvedValue({ products: [], totalPrice: 0 }),
  });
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
    expect(screen.getByText("$ 1200")).toBeInTheDocument();
    expect(useProduct).toHaveBeenCalledWith("p1");
  });

  it("shows colors, sizes, brands, and material as collapsible sections", () => {
    renderDetails();

    const sections = [
      ["Colors", "Select color Red"],
      ["Sizes", "Select size M"],
      ["Brands", "AtoZ"],
      ["Material", "Linen"],
    ];

    for (const [title] of sections) {
      const toggle = screen.getByRole("button", { name: `Toggle ${title}` });

      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(toggle.parentElement).toHaveClass(
        "flex",
        "items-center",
        "justify-between"
      );
    }

    expect(
      screen.queryByRole("button", { name: "Select color Red" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText("AtoZ")).not.toBeInTheDocument();
    expect(screen.queryByText("Linen")).not.toBeInTheDocument();

    for (const [title, content] of sections) {
      const toggle = screen.getByRole("button", { name: `Toggle ${title}` });

      fireEvent.click(toggle);

      expect(toggle).toHaveAttribute("aria-expanded", "true");
      if (title === "Colors" || title === "Sizes") {
        expect(
          screen.getByRole("button", { name: content })
        ).toBeInTheDocument();
      } else {
        expect(screen.getByText(content)).toBeInTheDocument();
      }

      fireEvent.click(toggle);

      expect(toggle).toHaveAttribute("aria-expanded", "false");
      if (title === "Colors" || title === "Sizes") {
        expect(
          screen.queryByRole("button", { name: content })
        ).not.toBeInTheDocument();
      } else {
        expect(screen.queryByText(content)).not.toBeInTheDocument();
      }
    }
  });

  it("shows a low-stock warning when the product is flagged", () => {
    useProduct.mockReturnValue(
      productState({
        data: { ...product, countInStock: 2, isLowStock: true },
      })
    );

    renderDetails();

    expect(
      screen.getByText("Only 2 left in stock — order soon.")
    ).toBeInTheDocument();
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

    fireEvent.click(screen.getByRole("button", { name: "Toggle Colors" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle Sizes" }));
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

describe("ProductDetails add to cart", () => {
  const selectVariant = () => {
    fireEvent.click(screen.getByRole("button", { name: "Toggle Colors" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle Sizes" }));
    fireEvent.click(screen.getByRole("button", { name: "Select color Red" }));
    fireEvent.click(screen.getByRole("button", { name: "Select size M" }));
  };

  it("requires a color and size before adding", () => {
    renderDetails();

    fireEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    expect(toast.error).toHaveBeenCalledWith(
      "Please select a size and a color before adding to the cart",
      { duration: 2000 }
    );
    expect(useCartStore.getState().addItem).not.toHaveBeenCalled();
  });

  it("adds the selected variant with the chosen quantity", async () => {
    renderDetails();
    selectVariant();
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    await waitFor(() =>
      expect(useCartStore.getState().addItem).toHaveBeenCalledTimes(1)
    );

    expect(useCartStore.getState().addItem).toHaveBeenCalledWith({
      productId: "p1",
      name: "Summer Linen Shirt",
      image: "https://example.com/front.jpg",
      price: 1200,
      size: "M",
      color: "Red",
      quantity: 2,
    });
    expect(toast.success).toHaveBeenCalledWith(
      "Product added to the cart successfully!",
      { duration: 2000 }
    );
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add to Cart" })
    ).toBeEnabled();
  });

  it("uses the discount price when the product is discounted", async () => {
    useProduct.mockReturnValue(
      productState({ data: { ...product, discountPrice: 900 } })
    );

    renderDetails();
    selectVariant();
    fireEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    await waitFor(() =>
      expect(useCartStore.getState().addItem).toHaveBeenCalledWith(
        expect.objectContaining({ price: 900 })
      )
    );
  });

  it("surfaces a stock error without losing the selection", async () => {
    const addItem = vi
      .fn()
      .mockRejectedValue(new Error("Only 10 more item(s) can be added"));
    useCartStore.setState({ addItem });

    renderDetails();
    selectVariant();
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Only 10 more item(s) can be added",
        { duration: 3000 }
      )
    );

    expect(addItem).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: "Select color Red" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "Select size M" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add to Cart" })
    ).toBeEnabled();
  });
  it("has no serious or critical axe violations", async () => {
    renderDetails();

    await expectAccessible();
  });
});
