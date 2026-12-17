import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  useAdminUsers,
  useDeleteUser,
  useUpdateUserRole,
} from "@/hooks/useAdminUsers";

const ROLES = [
  { value: "customer", label: "Customer" },
  { value: "admin", label: "Admin" },
];

const AdminUserManagement = () => {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [busyUserId, setBusyUserId] = useState(null);

  const {
    data,
    isPending,
    isError,
    error,
    refetch,
  } = useAdminUsers({ page, role, search });
  const { mutateAsync: changeRole } = useUpdateUserRole();
  const { mutateAsync: removeUser } = useDeleteUser();

  const users = data?.users ?? [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.totalPages ?? 0;

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleRoleFilter = (event) => {
    setPage(1);
    setRole(event.target.value);
  };

  const handleRoleChange = async (user, newRole) => {
    if (newRole === user.role) {
      return;
    }

    setBusyUserId(user._id);

    try {
      await changeRole({ userId: user._id, role: newRole });
      toast.success(`${user.name} is now ${newRole}`);
    } catch (err) {
      toast.error(err?.message || "Could not change the role");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDelete = async (user) => {
    const confirmed = window.confirm(
      `Delete ${user.name}? This cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    setBusyUserId(user._id);

    try {
      await removeUser(user._id);
      toast.success("User deleted successfully");
      // Deleting the only row on a later page would leave an empty view.
      if (users.length === 1 && currentPage > 1) {
        setPage(currentPage - 1);
      }
    } catch (err) {
      toast.error(err?.message || "Could not delete the user");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-2 md:p-6">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-2xl font-bold md:text-3xl">User Management</h1>
        <p className="text-sm text-slate-500">
          {total} {total === 1 ? "user" : "users"}
        </p>
      </div>

      <form
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={handleSearch}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="admin-user-search" className="text-sm font-medium">
            Search
          </label>
          <Input
            id="admin-user-search"
            type="search"
            placeholder="Name or email"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="admin-user-role" className="text-sm font-medium">
            Role
          </label>
          <select
            id="admin-user-role"
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            value={role}
            onChange={handleRoleFilter}
          >
            <option value="">All roles</option>
            {ROLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {isPending && <Loader message="Loading users…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load users"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && users.length === 0 && (
        <EmptyState message="No users found." />
      )}

      {!isPending && !isError && users.length > 0 && (
        <>
          <div className="overflow-x-auto shadow-md sm:rounded-lg">
            <table className="min-w-full text-left text-slate-500">
              <caption className="sr-only">
                Users with email, role, and actions
              </caption>
              <thead>
                <tr className="bg-gray-100 text-xs uppercase text-gray-700">
                  <th scope="col" className="px-4 py-3">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Email
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isBusy = busyUserId === user._id;

                  return (
                    <tr
                      key={user._id}
                      className="border-b hover:bg-slate-100"
                    >
                      <td className="whitespace-nowrap p-4 font-medium text-gray-900">
                        {user.name}
                      </td>
                      <td className="whitespace-nowrap p-4 font-medium text-gray-900">
                        {user.email}
                      </td>
                      <td className="whitespace-nowrap p-4">
                        <select
                          aria-label={`Role for ${user.name}`}
                          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
                          value={user.role}
                          disabled={isBusy}
                          onChange={(event) =>
                            handleRoleChange(user, event.target.value)
                          }
                        >
                          {ROLES.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap p-4">
                        <Button
                          type="button"
                          variant="destructive"
                          aria-label={`Delete ${user.name}`}
                          disabled={isBusy}
                          onClick={() => handleDelete(user)}
                        >
                          {isBusy ? "Working…" : "Delete"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-slate-500">
              Page {currentPage} of {Math.max(totalPages, 1)}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => setPage((previous) => Math.max(previous - 1, 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((previous) => previous + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminUserManagement;
