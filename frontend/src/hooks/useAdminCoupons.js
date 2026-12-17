import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getAdminCoupons } from "@/api/admin.js";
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
