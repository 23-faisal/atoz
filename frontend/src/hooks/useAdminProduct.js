import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAdminProduct,
  updateAdminProduct,
  uploadAdminImage,
} from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

/**
 * Load one product for editing, including unpublished drafts.
 */
export const useAdminProduct = (productId) =>
  useQuery({
    queryKey: queryKeys.admin.product(productId),
    queryFn: () => getAdminProduct(productId),
    select: (payload) => payload?.product ?? null,
    enabled: Boolean(productId),
  });

/**
 * Save a product and refresh every cached view of it: the admin editor/list
 * and the public catalogue.
 */
export const useUpdateProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productId, product }) =>
      updateAdminProduct(productId, product),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.productsRoot,
      });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
};

/**
 * Upload one product image. The API returns the Cloudinary secure URL and
 * public id; the editor only stores the URL.
 */
export const useUploadProductImage = () =>
  useMutation({
    mutationFn: (file) => uploadAdminImage(file),
  });
