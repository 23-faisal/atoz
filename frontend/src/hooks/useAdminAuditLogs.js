import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getAdminAuditLogs } from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

export const DEFAULT_ADMIN_AUDIT_PAGE_SIZE = 20;

/**
 * Paginated admin audit log list, newest first.
 *
 * The previous page stays visible while the next page loads, which avoids a
 * full-page spinner on every pagination click.
 */
export const useAdminAuditLogs = ({
  page = 1,
  pageSize = DEFAULT_ADMIN_AUDIT_PAGE_SIZE,
} = {}) =>
  useQuery({
    queryKey: queryKeys.admin.auditLogs({ page, pageSize }),
    queryFn: () => getAdminAuditLogs({ page, pageSize }),
    select: (payload) => ({
      auditLogs: Array.isArray(payload?.auditLogs) ? payload.auditLogs : [],
      total: payload?.total ?? 0,
      page: payload?.page ?? page,
      pageSize: payload?.pageSize ?? pageSize,
      totalPages: payload?.totalPages ?? 0,
    }),
    placeholderData: keepPreviousData,
  });
