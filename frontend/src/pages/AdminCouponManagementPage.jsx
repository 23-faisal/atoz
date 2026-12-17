import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  useAdminCoupons,
  useDeleteCoupon,
} from "@/hooks/useAdminCoupons";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const formatDate = (value) => {
  if (!value) {
    return "Never";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleDateString();
};

const formatDiscount = (coupon) =>
  coupon.discountType === "percentage"
    ? `${Number(coupon.value || 0)}% off`
    : `${formatPrice(coupon.value)} off`;

const AdminCouponManagementPage = () => {
  const [page, setPage] = useState(1);
  const [isActive, setIsActive] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const { data, isPending, isError, error, refetch } = useAdminCoupons({
    page,
    search,
    isActive,
  });
  const { mutateAsync: removeCoupon } = useDeleteCoupon();

  const coupons = data?.coupons ?? [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.totalPages ?? 0;

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleActiveFilter = (event) => {
    setPage(1);
    setIsActive(event.target.value);
  };

  const handleDelete = async (coupon) => {
    const confirmed = window.confirm(
      `Delete coupon ${coupon.code}? This cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(coupon._id);

    try {
      await removeCoupon(coupon._id);
      toast.success("Coupon deleted successfully");
      if (coupons.length === 1 && currentPage > 1) {
        setPage(currentPage - 1);
      }
    } catch (err) {
      toast.error(err?.message || "Could not delete the coupon");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-2 md:p-6">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Coupons</h1>
          <p className="text-sm text-slate-500">
            {total} {total === 1 ? "coupon" : "coupons"}
          </p>
        </div>
        <Link to="/admin/coupons/new">
          <Button>Add Coupon</Button>
        </Link>
      </div>

      <form
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={handleSearch}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="admin-coupon-search" className="text-sm font-medium">
            Search
          </label>
          <Input
            id="admin-coupon-search"
            type="search"
            placeholder="Coupon code"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="admin-coupon-status" className="text-sm font-medium">
            Status
          </label>
          <select
            id="admin-coupon-status"
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            value={isActive}
            onChange={handleActiveFilter}
          >
            <option value="">All coupons</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {isPending && <Loader message="Loading coupons…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load coupons"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && coupons.length === 0 && (
        <EmptyState message="No coupons found." />
      )}

      {!isPending && !isError && coupons.length > 0 && (
        <>
          <div className="overflow-x-auto shadow-md sm:rounded-lg">
            <table className="min-w-full text-left text-slate-500">
              <caption className="sr-only">
                Coupon codes and discount rules
              </caption>
              <thead>
                <tr className="bg-gray-100 text-xs uppercase text-gray-700">
                  <th scope="col" className="px-4 py-3">
                    Code
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Discount
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Min order
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Max discount
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Expires
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => {
                  const isDeleting = deletingId === coupon._id;

                  return (
                    <tr key={coupon._id} className="border-b hover:bg-slate-100">
                      <td className="whitespace-nowrap p-4 font-mono font-medium text-gray-900">
                        {coupon.code}
                      </td>
                      <td className="whitespace-nowrap p-4 font-medium text-gray-900">
                        {formatDiscount(coupon)}
                      </td>
                      <td className="whitespace-nowrap p-4">
                        {Number(coupon.minOrderValue || 0) > 0
                          ? formatPrice(coupon.minOrderValue)
                          : "None"}
                      </td>
                      <td className="whitespace-nowrap p-4">
                        {Number(coupon.maxDiscount || 0) > 0
                          ? formatPrice(coupon.maxDiscount)
                          : "None"}
                      </td>
                      <td className="whitespace-nowrap p-4">
                        <time dateTime={coupon.expiresAt || undefined}>
                          {formatDate(coupon.expiresAt)}
                        </time>
                      </td>
                      <td className="whitespace-nowrap p-4">
                        <span
                          className={
                            coupon.isActive
                              ? "rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-800"
                              : "rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"
                          }
                        >
                          {coupon.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="flex gap-2 whitespace-nowrap p-4">
                        <Link to={`/admin/coupons/${coupon._id}/edit`}>
                          <Button variant="secondary">Edit</Button>
                        </Link>
                        <Button
                          type="button"
                          variant="destructive"
                          aria-label={`Delete ${coupon.code}`}
                          disabled={isDeleting}
                          onClick={() => handleDelete(coupon)}
                        >
                          {isDeleting ? "Deleting…" : "Delete"}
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

export default AdminCouponManagementPage;
