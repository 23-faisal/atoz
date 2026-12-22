import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  deleteAdminProduct,
  getAdminProducts,
  updateAdminProductStatus,
} from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

export const DEFAULT_ADMIN_PRODUCTS_PAGE_SIZE = 10;

/**
 * Paginated admin product list. Unlike the public catalogue this includes
 * drafts, and `isPublished` can be "true", "false", or "" for both.
 */
export const useAdminProducts = ({
  page = 1,
  pageSize = DEFAULT_ADMIN_PRODUCTS_PAGE_SIZE,
  search = "",
  isPublished = "",
} = {}) =>
  useQuery({
    queryKey: queryKeys.admin.products({ page, pageSize, search, isPublished }),
    queryFn: () =>
      getAdminProducts({
        page,
        pageSize,
        search: search || undefined,
        isPublished: isPublished === "" ? undefined : isPublished,
      }),
    select: (payload) => ({
      products: Array.isArray(payload?.products) ? payload.products : [],
      total: payload?.total ?? 0,
      page: payload?.page ?? page,
      pageSize: payload?.pageSize ?? pageSize,
      totalPages: payload?.totalPages ?? 0,
    }),
    placeholderData: keepPreviousData,
  });

/**
 * Publish or unpublish one product from the admin table. Updates cached rows
 * immediately so the switch flips without waiting for a refetch, then
 * invalidates the admin and public product queries.
 */
export const useUpdateProductStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productId, isPublished }) =>
      updateAdminProductStatus(productId, isPublished),
    onSuccess: (_response, { productId, isPublished }) => {
      queryClient.setQueriesData(
        { queryKey: queryKeys.admin.productsRoot },
        (previous) => {
          if (!Array.isArray(previous?.products)) {
            return previous;
          }

          return {
            ...previous,
            products: previous.products.map((product) =>
              product._id === productId
                ? { ...product, isPublished }
                : product
            ),
          };
        }
      );
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.productsRoot,
      });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
};

/**
 * Delete a product and refresh both the admin table and the public catalogue.
 */
export const useDeleteProduct = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId) => deleteAdminProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.productsRoot,
      });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
};
