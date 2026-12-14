import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  deleteAdminUser,
  getAdminUsers,
  updateAdminUserRole,
} from "@/api/admin.js";
import { queryKeys } from "@/lib/queryClient.js";

export const DEFAULT_ADMIN_USERS_PAGE_SIZE = 10;

/**
 * Paginated admin user list with an optional role filter and search.
 *
 * The previous page stays visible while the next page loads, which avoids a
 * full-page spinner on every pagination click.
 */
export const useAdminUsers = ({
  page = 1,
  pageSize = DEFAULT_ADMIN_USERS_PAGE_SIZE,
  role = "",
  search = "",
} = {}) =>
  useQuery({
    queryKey: queryKeys.admin.users({ page, pageSize, role, search }),
    queryFn: () =>
      getAdminUsers({
        page,
        pageSize,
        role: role || undefined,
        search: search || undefined,
      }),
    select: (payload) => ({
      users: Array.isArray(payload?.users) ? payload.users : [],
      total: payload?.total ?? 0,
      page: payload?.page ?? page,
      pageSize: payload?.pageSize ?? pageSize,
      totalPages: payload?.totalPages ?? 0,
    }),
    placeholderData: keepPreviousData,
  });

/**
 * Change a user's role and refresh the admin user list.
 */
export const useUpdateUserRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }) => updateAdminUserRole(userId, role),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.usersRoot }),
  });
};

/**
 * Delete a user and refresh the admin user list.
 */
export const useDeleteUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId) => deleteAdminUser(userId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.usersRoot }),
  });
};
