import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addWishlistItem,
  getWishlist,
  removeWishlistItem,
} from "@/api/wishlist.js";
import { queryKeys } from "@/lib/queryClient.js";

/**
 * The signed-in customer's saved products.
 *
 * Guests pass `{ enabled: false }` so an unauthenticated request is never sent.
 */
export const useWishlist = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: queryKeys.wishlist.root,
    queryFn: getWishlist,
    select: (payload) =>
      Array.isArray(payload?.products) ? payload.products : [],
    enabled,
  });

const useInvalidateWishlist = () => {
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.wishlist.root });
};

export const useAddToWishlist = () => {
  const invalidate = useInvalidateWishlist();

  return useMutation({
    mutationFn: (productId) => addWishlistItem(productId),
    onSuccess: invalidate,
  });
};

export const useRemoveFromWishlist = () => {
  const invalidate = useInvalidateWishlist();

  return useMutation({
    mutationFn: (productId) => removeWishlistItem(productId),
    onSuccess: invalidate,
  });
};
