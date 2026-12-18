import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import { useAdminAuditLogs } from "@/hooks/useAdminAuditLogs";
import { useAdminUsers } from "@/hooks/useAdminUsers";

const formatTime = (value) => {
  if (!value) {
    return "Unknown";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
};

const isValidDateInput = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime());

const startOfDay = (value) =>
  value ? `${value}T00:00:00.000Z` : "";

const endOfDay = (value) =>
  value ? `${value}T23:59:59.999Z` : "";

const EMPTY_FILTERS = { admin: "", from: "", to: "" };

const AdminAuditLogPage = () => {
  const [page, setPage] = useState(1);
  const [adminFilter, setAdminFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [filterError, setFilterError] = useState("");

  const { data: adminData } = useAdminUsers({
    role: "admin",
    pageSize: 100,
  });
  const admins = adminData?.users ?? [];

  const { data, isPending, isError, error, refetch } = useAdminAuditLogs({
    page,
    ...(appliedFilters.admin ? { admin: appliedFilters.admin } : {}),
    ...(appliedFilters.from ? { from: appliedFilters.from } : {}),
    ...(appliedFilters.to ? { to: appliedFilters.to } : {}),
  });

  const auditLogs = data?.auditLogs ?? [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.totalPages ?? 0;

  const handleApplyFilters = (event) => {
    event.preventDefault();

    if (
      (fromDate && !isValidDateInput(fromDate)) ||
      (toDate && !isValidDateInput(toDate))
    ) {
      setFilterError("Enter valid dates.");
      return;
    }

    if (fromDate && toDate && fromDate > toDate) {
      setFilterError("Start date must be on or before end date.");
      return;
    }

    setFilterError("");
    setPage(1);
    setAppliedFilters({
      admin: adminFilter,
      from: startOfDay(fromDate),
      to: endOfDay(toDate),
    });
  };

  const handleClearFilters = () => {
    setAdminFilter("");
    setFromDate("");
    setToDate("");
    setFilterError("");
    setPage(1);
    setAppliedFilters(EMPTY_FILTERS);
  };

  return (
    <div className="mx-auto max-w-7xl p-2 md:p-6">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-2xl font-bold md:text-3xl">Audit Log</h1>
        <p className="text-sm text-slate-500">
          {total} {total === 1 ? "entry" : "entries"}
        </p>
      </div>

      <form
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
        onSubmit={handleApplyFilters}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="admin-audit-admin" className="text-sm font-medium">
            Admin
          </label>
          <select
            id="admin-audit-admin"
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            value={adminFilter}
            onChange={(event) => setAdminFilter(event.target.value)}
          >
            <option value="">All admins</option>
            {admins.map((admin) => (
              <option key={admin._id} value={admin._id}>
                {admin.name} ({admin.email})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="admin-audit-from" className="text-sm font-medium">
            From
          </label>
          <Input
            id="admin-audit-from"
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="admin-audit-to" className="text-sm font-medium">
            To
          </label>
          <Input
            id="admin-audit-to"
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </div>

        <div className="flex gap-2">
          <Button type="submit" variant="outline">
            Apply filters
          </Button>
          <Button type="button" variant="outline" onClick={handleClearFilters}>
            Clear filters
          </Button>
        </div>
      </form>

      {filterError && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {filterError}
        </p>
      )}

      {isPending && <Loader message="Loading audit logs…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load audit logs"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && auditLogs.length === 0 && (
        <EmptyState message="No audit entries found." />
      )}

      {!isPending && !isError && auditLogs.length > 0 && (
        <>
          <div className="overflow-x-auto shadow-md sm:rounded-lg">
            <table className="min-w-full text-left text-slate-600">
              <caption className="sr-only">
                Administrative changes recorded by the server
              </caption>
              <thead>
                <tr className="bg-gray-100 text-xs uppercase text-gray-700">
                  <th scope="col" className="px-4 py-3">
                    Time
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Admin
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Method
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Path
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((entry) => (
                  <tr
                    key={entry._id}
                    className="border-b hover:bg-slate-100"
                  >
                    <td className="whitespace-nowrap p-4 font-medium text-gray-900">
                      <time dateTime={entry.createdAt}>
                        {formatTime(entry.createdAt)}
                      </time>
                    </td>
                    <td className="whitespace-nowrap p-4">
                      <span className="block font-medium text-gray-900">
                        {entry.admin?.name ?? "Unknown admin"}
                      </span>
                      {entry.admin?.email && (
                        <span className="block text-sm text-slate-600">
                          {entry.admin.email}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap p-4 font-mono text-xs font-medium text-gray-900">
                      {entry.method}
                    </td>
                    <td className="break-all p-4 font-mono text-xs text-gray-900">
                      {entry.path}
                    </td>
                    <td className="whitespace-nowrap p-4 font-medium text-gray-900">
                      {entry.status}
                    </td>
                  </tr>
                ))}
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

export default AdminAuditLogPage;
