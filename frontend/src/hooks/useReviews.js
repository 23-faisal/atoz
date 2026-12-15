import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteProductReview,
  getProductReviews,
  saveProductReview,
} from "@/api/products.js";
import { queryKeys } from "@/lib/queryClient.js";

/**
 * Reviews for one product, newest first (ordering is done by the API).
 */
export const useProductReviews = (productId) =>
  useQuery({
    queryKey: queryKeys.products.reviews(productId),
    queryFn: () => getProductReviews(productId),
    select: (payload) =>
      Array.isArray(payload?.reviews) ? payload.reviews : [],
    enabled: Boolean(productId),
  });

/**
 * Refresh everything a review write can change: the review list, the product
 * summary (rating/numReviews), and any cached product lists showing ratings.
 */
const useInvalidateReviews = (productId) => {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.products.reviews(productId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.products.detail(productId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.products.listsRoot,
      }),
    ]);
};

export const useSaveReview = (productId) => {
  const invalidate = useInvalidateReviews(productId);

  return useMutation({
    mutationFn: (review) => saveProductReview(productId, review),
    onSuccess: invalidate,
  });
};

export const useDeleteReview = (productId) => {
  const invalidate = useInvalidateReviews(productId);

  return useMutation({
    mutationFn: () => deleteProductReview(productId),
    onSuccess: invalidate,
  });
};
