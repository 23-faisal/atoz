import { useQuery } from "@tanstack/react-query";
import { getAdminMetrics } from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

/**
 * Dashboard totals and the newest orders. Missing or malformed fields fall
 * back to zero/empty so the page never crashes on an unexpected payload.
 */
export const useAdminMetrics = () =>
  useQuery({
    queryKey: queryKeys.admin.metrics,
    queryFn: getAdminMetrics,
    select: (payload) => {
      const metrics = payload?.metrics ?? {};

      return {
        revenue: Number(metrics.revenue ?? 0),
        orderCount: Number(metrics.orderCount ?? 0),
        productCount: Number(metrics.productCount ?? 0),
        userCount: Number(metrics.userCount ?? 0),
        recentOrders: Array.isArray(metrics.recentOrders)
          ? metrics.recentOrders
          : [],
      };
    },
  });
