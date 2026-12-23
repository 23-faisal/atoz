import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: vi.fn(),
  useAddToWishlist: vi.fn(),
  useRemoveFromWishlist: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import WishlistButton from "@/components/Wishlist/WishlistButton";
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlist,
} from "@/hooks/useWishlist";
import useAuthStore from "@/store/authStore";
import { toast } from "sonner";

const authInitialState = useAuthStore.getState();

let addItem;
let removeItem;

beforeEach(() => {
  vi.clearAllMocks();

  useAuthStore.setState(
    {
      ...authInitialState,
      user: {
        _id: "u1",
        name: "Wishlist User",
        email: "wishlist@example.com",
        role: "customer",
      },
      initialized: true,
      loading: false,
    },
    true
  );

  addItem = vi.fn().mockResolvedValue({ success: true });
  removeItem = vi.fn().mockResolvedValue({ success: true });

  useWishlist.mockReturnValue({ data: [] });
  useAddToWishlist.mockReturnValue({ mutateAsync: addItem, isPending: false });
  useRemoveFromWishlist.mockReturnValue({
    mutateAsync: removeItem,
    isPending: false,
  });
});

describe("WishlistButton", () => {
  it("saves an unsaved product", async () => {
    render(<WishlistButton productId="p1" />);

    const button = screen.getByRole("button", { name: "Save to wishlist" });
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);

    await waitFor(() => expect(addItem).toHaveBeenCalledWith("p1"));
    expect(toast.success).toHaveBeenCalledWith("Saved to wishlist.");
  });

  it("removes an already saved product", async () => {
    useWishlist.mockReturnValue({ data: [{ _id: "p1", name: "Shirt" }] });

    render(<WishlistButton productId="p1" />);

    const button = screen.getByRole("button", { name: "Saved to wishlist" });
    expect(button).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(button);

    await waitFor(() => expect(removeItem).toHaveBeenCalledWith("p1"));
    expect(toast.success).toHaveBeenCalledWith("Removed from wishlist.");
  });

  it("asks guests to log in without calling the API", () => {
    useAuthStore.setState({ user: null, initialized: true, loading: false });

    render(<WishlistButton productId="p1" />);

    fireEvent.click(screen.getByRole("button", { name: "Save to wishlist" }));

    expect(toast.error).toHaveBeenCalledWith(
      "Please log in to save products."
    );
    expect(addItem).not.toHaveBeenCalled();
  });

  it("reports a failed save", async () => {
    addItem.mockRejectedValue(new Error("Could not save this product"));
    render(<WishlistButton productId="p1" />);

    fireEvent.click(screen.getByRole("button", { name: "Save to wishlist" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not save this product")
    );
  });

  it("renders an icon-only heart that saves a product", async () => {
    render(
      <WishlistButton productId="p1" productName="Linen Shirt" iconOnly />
    );

    const button = screen.getByRole("button", {
      name: "Save Linen Shirt to wishlist",
    });
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);

    await waitFor(() => expect(addItem).toHaveBeenCalledWith("p1"));
    expect(toast.success).toHaveBeenCalledWith("Saved to wishlist.");
  });

  it("renders a saved heart that removes a product", async () => {
    useWishlist.mockReturnValue({ data: [{ _id: "p1", name: "Linen Shirt" }] });

    render(
      <WishlistButton productId="p1" productName="Linen Shirt" iconOnly />
    );

    const button = screen.getByRole("button", {
      name: "Remove Linen Shirt from wishlist",
    });
    expect(button).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(button);

    await waitFor(() => expect(removeItem).toHaveBeenCalledWith("p1"));
    expect(toast.success).toHaveBeenCalledWith("Removed from wishlist.");
  });
});
