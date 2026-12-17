import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getAdminAuditLogs } from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

export const DEFAULT_ADMIN_AUDIT_PAGE_SIZE = 20;

/**
 * Paginated admin audit log list, newest first.
 *
 * The previous page stays visible while the next page loads, which avoids a
 * full-page spinner on every pagination click. Optional `admin`, `from`, and
 * `to` filters match the backend query parameters.
 */
export const useAdminAuditLogs = ({
  page = 1,
  pageSize = DEFAULT_ADMIN_AUDIT_PAGE_SIZE,
  admin = "",
  from = "",
  to = "",
} = {}) =>
  useQuery({
    queryKey: queryKeys.admin.auditLogs({ page, pageSize, admin, from, to }),
    queryFn: () =>
      getAdminAuditLogs({
        page,
        pageSize,
        ...(admin ? { admin } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      }),
    select: (payload) => ({
      auditLogs: Array.isArray(payload?.auditLogs) ? payload.auditLogs : [],
      total: payload?.total ?? 0,
      page: payload?.page ?? page,
      pageSize: payload?.pageSize ?? pageSize,
      totalPages: payload?.totalPages ?? 0,
    }),
    placeholderData: keepPreviousData,
  });
