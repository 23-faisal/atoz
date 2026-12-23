import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: vi.fn(),
  useAddToWishlist: vi.fn(),
  useRemoveFromWishlist: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import WishlistPage from "@/pages/WishlistPage";
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlist,
} from "@/hooks/useWishlist";
import { toast } from "sonner";

const makeProduct = (overrides = {}) => ({
  _id: "p1",
  name: "Saved Shirt",
  price: 1200,
  images: [{ url: "https://example.com/saved.jpg", altText: "saved" }],
  ...overrides,
});

const wishlistState = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

let removeItem;

const renderPage = () =>
  render(
    <MemoryRouter>
      <WishlistPage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  removeItem = vi.fn().mockResolvedValue({ success: true });
  useWishlist.mockReturnValue(wishlistState());
  useAddToWishlist.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({ success: true }),
    isPending: false,
  });
  useRemoveFromWishlist.mockReturnValue({
    mutateAsync: removeItem,
    isPending: false,
  });
});

describe("WishlistPage", () => {
  it("shows a loader while the wishlist is loading", () => {
    useWishlist.mockReturnValue(
      wishlistState({ data: undefined, isPending: true })
    );

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading your wishlist…"
    );
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useWishlist.mockReturnValue(
      wishlistState({
        isError: true,
        error: new Error("Could not load your wishlist"),
        refetch,
      })
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load your wishlist"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state", () => {
    renderPage();

    expect(screen.getByText("Your wishlist is empty.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Continue shopping" })
    ).toHaveAttribute("href", "/collections/all");
  });

  it("lists saved products with links and prices", () => {
    useWishlist.mockReturnValue(
      wishlistState({
        data: [
          makeProduct(),
          makeProduct({
            _id: "p2",
            name: "Saved Cap",
            price: 500,
            discountPrice: 400,
            images: [],
          }),
        ],
      })
    );

    renderPage();

    expect(screen.getByRole("link", { name: /Saved Shirt/ })).toHaveAttribute(
      "href",
      "/product/p1"
    );
    expect(screen.getByRole("link", { name: /Saved Cap/ })).toHaveAttribute(
      "href",
      "/product/p2"
    );
    expect(screen.getByText("$ 1,200")).toBeInTheDocument();
    expect(screen.getByText("$ 500")).toHaveClass("line-through");
    expect(screen.getByText("$ 400")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(2);
  });

  it("caps the wishlist grid at three columns on larger screens", () => {
    useWishlist.mockReturnValue(wishlistState({ data: [makeProduct()] }));

    const { container } = renderPage();
    const grid = container.querySelector("ul");

    expect(grid).toHaveClass(
      "grid-cols-1",
      "sm:grid-cols-2",
      "lg:grid-cols-3"
    );
    expect(grid.className).not.toContain("grid-cols-4");
  });

  it("removes a saved product", async () => {
    useWishlist.mockReturnValue(
      wishlistState({ data: [makeProduct()] })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() => expect(removeItem).toHaveBeenCalledWith("p1"));
    expect(toast.success).toHaveBeenCalledWith("Removed from wishlist.");
  });

  it("reports a failed removal", async () => {
    useWishlist.mockReturnValue(
      wishlistState({ data: [makeProduct()] })
    );
    removeItem.mockRejectedValue(new Error("Could not remove this product"));

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not remove this product")
    );
  });
  it("has no serious or critical axe violations", async () => {
    renderPage();

    await expectAccessible();
  });
});
