import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createAdminCoupon,
  deleteAdminCoupon,
  getAdminCoupon,
  getAdminCoupons,
  updateAdminCoupon,
} from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

export const DEFAULT_ADMIN_COUPONS_PAGE_SIZE = 10;

/**
 * Paginated admin coupon list. `isActive` can be "true", "false", or "" for
 * both states; `search` matches coupon codes case-insensitively on the server.
 */
export const useAdminCoupons = ({
  page = 1,
  pageSize = DEFAULT_ADMIN_COUPONS_PAGE_SIZE,
  search = "",
  isActive = "",
} = {}) =>
  useQuery({
    queryKey: queryKeys.admin.coupons({ page, pageSize, search, isActive }),
    queryFn: () =>
      getAdminCoupons({
        page,
        pageSize,
        search: search || undefined,
        isActive: isActive === "" ? undefined : isActive,
      }),
    select: (payload) => ({
      coupons: Array.isArray(payload?.coupons) ? payload.coupons : [],
      total: payload?.total ?? 0,
      page: payload?.page ?? page,
      pageSize: payload?.pageSize ?? pageSize,
      totalPages: payload?.totalPages ?? 0,
    }),
    placeholderData: keepPreviousData,
  });

/**
 * Load one coupon for the edit form.
 */
export const useAdminCoupon = (couponId) =>
  useQuery({
    queryKey: queryKeys.admin.coupon(couponId),
    queryFn: () => getAdminCoupon(couponId),
    select: (payload) => payload?.coupon ?? null,
    enabled: Boolean(couponId),
  });

/**
 * Create a coupon and refresh every admin coupon query.
 */
export const useCreateCoupon = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (coupon) => createAdminCoupon(coupon),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.couponsRoot,
      }),
  });
};

/**
 * Update a coupon and refresh every admin coupon query.
 */
export const useUpdateCoupon = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ couponId, coupon }) => updateAdminCoupon(couponId, coupon),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.couponsRoot,
      }),
  });
};

/**
 * Delete a coupon and refresh every admin coupon query.
 */
export const useDeleteCoupon = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (couponId) => deleteAdminCoupon(couponId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.couponsRoot,
      }),
  });
};
