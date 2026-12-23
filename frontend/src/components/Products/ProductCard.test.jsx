import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: vi.fn(),
  useAddToWishlist: vi.fn(),
  useRemoveFromWishlist: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import ProductCard from "@/components/Products/ProductCard";
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlist,
} from "@/hooks/useWishlist";
import useCartStore from "@/store/cartStore";
import { toast } from "sonner";

const makeProduct = (overrides = {}) => ({
  _id: "product-1",
  name: "Linen Shirt",
  price: 2500,
  countInStock: 5,
  sizes: ["S", "M"],
  colors: ["Red", "White"],
  images: [
    {
      url: "https://example.com/linen-shirt.jpg",
      altText: "White linen shirt",
    },
  ],
  ...overrides,
});

const renderCard = (product = makeProduct(), children = null) =>
  render(
    <MemoryRouter>
      <ProductCard product={product}>{children}</ProductCard>
    </MemoryRouter>
  );

let addItem;

beforeEach(() => {
  vi.clearAllMocks();
  addItem = vi.fn().mockResolvedValue({ products: [], totalPrice: 0 });
  useCartStore.setState({ addItem });

  useWishlist.mockReturnValue({ data: [] });
  useAddToWishlist.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({ success: true }),
    isPending: false,
  });
  useRemoveFromWishlist.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({ success: true }),
    isPending: false,
  });
});

describe("ProductCard", () => {
  it("renders the shared card layout with a lazy image and product link", () => {
    renderCard();

    const image = screen.getByRole("img", { name: "White linen shirt" });

    expect(image).toHaveAttribute(
      "src",
      "https://example.com/linen-shirt.jpg"
    );
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(
      screen.getByRole("link", { name: /Linen Shirt/ })
    ).toHaveAttribute("href", "/product/product-1");
    expect(screen.getByText("$ 2,500")).toBeInTheDocument();
  });

  it("shows regular and discounted prices on the same line", () => {
    renderCard(makeProduct({ discountPrice: 2100 }));

    const regular = screen.getByText("$ 2,500");
    const discounted = screen.getByText("$ 2,100");

    expect(regular).toHaveClass("line-through");
    expect(discounted.parentElement).toBe(regular.parentElement);
    expect(discounted.parentElement).toHaveClass("flex", "whitespace-nowrap");
  });

  it("does not strike through the price when there is no discount", () => {
    renderCard();

    expect(screen.getByText("$ 2,500")).not.toHaveClass("line-through");
  });

  it("renders optional card actions below the product link", () => {
    renderCard(makeProduct(), <button type="button">Remove</button>);

    expect(
      screen.getByRole("button", { name: "Remove" })
    ).toBeInTheDocument();
  });

  it("shows add to cart beside the name and price instead of a view product CTA", () => {
    const { container } = renderCard();
    const card = container.querySelector("article");

    expect(screen.queryByText("View product")).not.toBeInTheDocument();

    const addButton = within(card).getByRole("button", {
      name: "Add to cart",
    });
    expect(addButton).toBeInTheDocument();
    expect(addButton.parentElement).toHaveClass(
      "flex",
      "items-start",
      "justify-between"
    );
  });

  it("adds the default variant to the cart", async () => {
    renderCard(makeProduct({ discountPrice: 2100 }));

    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));

    await waitFor(() => expect(addItem).toHaveBeenCalledTimes(1));

    expect(addItem).toHaveBeenCalledWith({
      productId: "product-1",
      name: "Linen Shirt",
      image: "https://example.com/linen-shirt.jpg",
      price: 2100,
      size: "S",
      color: "Red",
      quantity: 1,
    });
    expect(toast.success).toHaveBeenCalledWith(
      "Product added to the cart successfully!",
      { duration: 2000 }
    );
  });

  it("reports a failed add to cart", async () => {
    addItem.mockRejectedValue(new Error("Only 5 more item(s) can be added"));
    renderCard();

    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Only 5 more item(s) can be added",
        { duration: 3000 }
      )
    );
  });

  it("disables add to cart when the product is out of stock", () => {
    renderCard(makeProduct({ countInStock: 0 }));

    expect(
      screen.getByRole("button", { name: "Out of stock" })
    ).toBeDisabled();
  });

  it("keeps the love button visible on small screens and reveals it on hover/focus for larger screens", () => {
    const { container } = renderCard();
    const card = container.querySelector("article");
    const heart = screen.getByRole("button", {
      name: "Save Linen Shirt to wishlist",
    });

    expect(card).toHaveClass(
      "group",
      "shadow-xl",
      "shadow-slate-900/15",
      "dark:shadow-sm",
      "hover:shadow-2xl",
      "focus-within:shadow-2xl"
    );
    expect(heart).toHaveClass(
      "absolute",
      "right-3",
      "top-3",
      "opacity-100",
      "md:opacity-0",
      "md:group-hover:opacity-100",
      "md:group-focus-within:opacity-100"
    );
    expect(heart.parentElement).toHaveClass("relative", "overflow-hidden");
  });
});
