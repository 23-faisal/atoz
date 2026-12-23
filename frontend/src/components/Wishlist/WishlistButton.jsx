import { Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  useAddToWishlist,
  useRemoveFromWishlist,
  useWishlist,
} from "@/hooks/useWishlist";
import useAuthStore from "@/store/authStore";

/**
 * Save/remove toggle shown on product details and product cards.
 *
 * Guests are prompted to log in; the wishlist query stays disabled for them so
 * no unauthenticated request is sent.
 */
const WishlistButton = ({
  productId,
  productName = "",
  iconOnly = false,
  className = "",
}) => {
  const user = useAuthStore((state) => state.user);
  const { data: products = [] } = useWishlist({ enabled: Boolean(user) });
  const { mutateAsync: addItem, isPending: isAdding } = useAddToWishlist();
  const { mutateAsync: removeItem, isPending: isRemoving } =
    useRemoveFromWishlist();

  const saved = products.some((product) => product._id === productId);
  const busy = isAdding || isRemoving;

  const handleClick = async () => {
    if (!user) {
      toast.error("Please log in to save products.");
      return;
    }

    try {
      if (saved) {
        await removeItem(productId);
        toast.success("Removed from wishlist.");
      } else {
        await addItem(productId);
        toast.success("Saved to wishlist.");
      }
    } catch (error) {
      toast.error(error?.message || "Could not update your wishlist");
    }
  };

  if (iconOnly) {
    const label = saved
      ? `Remove ${productName || "product"} from wishlist`
      : `Save ${productName || "product"} to wishlist`;

    return (
      <Button
        type="button"
        variant={saved ? "default" : "outline"}
        size="icon"
        aria-label={label}
        title={label}
        aria-pressed={saved}
        disabled={busy}
        onClick={handleClick}
        className={`rounded-full ${className}`}
      >
        <Heart
          className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
          aria-hidden="true"
        />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant={saved ? "default" : "outline"}
      aria-pressed={saved}
      disabled={busy}
      onClick={handleClick}
      className={className}
    >
      {busy ? "Updating…" : saved ? "Saved to wishlist" : "Save to wishlist"}
    </Button>
  );
};

export default WishlistButton;
