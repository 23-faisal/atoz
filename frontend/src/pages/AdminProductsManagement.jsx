import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  useAdminProducts,
  useDeleteProduct,
  useUpdateProductStatus,
} from "@/hooks/useAdminProducts";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const AdminProductsManagement = () => {
  const [page, setPage] = useState(1);
  const [isPublished, setIsPublished] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  const {
    data,
    isPending,
    isError,
    error,
    refetch,
  } = useAdminProducts({ page, search, isPublished });
  const { mutateAsync: removeProduct } = useDeleteProduct();
  const { mutateAsync: updateProductStatus } = useUpdateProductStatus();

  const products = data?.products ?? [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.totalPages ?? 0;

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handlePublishFilter = (event) => {
    setPage(1);
    setIsPublished(event.target.value);
  };

  const handleTogglePublished = async (product) => {
    const nextPublished = !product.isPublished;
    setUpdatingStatusId(product._id);

    try {
      await updateProductStatus({
        productId: product._id,
        isPublished: nextPublished,
      });
      toast.success(
        nextPublished ? "Product published" : "Product moved to draft"
      );
    } catch (err) {
      toast.error(err?.message || "Could not update the product status");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async (product) => {
    const confirmed = window.confirm(
      `Delete ${product.name}? This cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(product._id);

    try {
      await removeProduct(product._id);
      toast.success("Product deleted successfully");
      if (products.length === 1 && currentPage > 1) {
        setPage(currentPage - 1);
      }
    } catch (err) {
      toast.error(err?.message || "Could not delete the product");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-2 md:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">All Products</h1>
          <p className="mt-1 text-sm text-slate-500">
            {total} {total === 1 ? "product" : "products"}
          </p>
        </div>
        <Link to="/admin/products/new">
          <Button>Add Product</Button>
        </Link>
      </div>

      <form
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={handleSearch}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="admin-product-search" className="text-sm font-medium">
            Search
          </label>
          <Input
            id="admin-product-search"
            type="search"
            placeholder="Name or SKU"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="admin-product-status"
            className="text-sm font-medium"
          >
            Status
          </label>
          <select
            id="admin-product-status"
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            value={isPublished}
            onChange={handlePublishFilter}
          >
            <option value="">All products</option>
            <option value="true">Published</option>
            <option value="false">Drafts</option>
          </select>
        </div>

        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {isPending && <Loader message="Loading products…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load products"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && products.length === 0 && (
        <EmptyState message="No products found." />
      )}

      {!isPending && !isError && products.length > 0 && (
        <>
          <div className="overflow-x-auto sm:rounded-lg">
            <table className="min-w-full text-left text-slate-600">
              <caption className="sr-only">
                Products with price, SKU, stock, publish state, and actions
              </caption>
              <thead className="bg-gray-100 text-xs uppercase text-gray-700">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3">
                    SKU
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Stock
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {products.map((product) => {
                  const isDeleting = deletingId === product._id;

                  return (
                    <tr key={product._id} className="border-b hover:bg-slate-100">
                      <td className="whitespace-nowrap p-4 font-medium text-gray-900">
                        <div className="flex items-center gap-3">
                          {product.images?.[0]?.url ? (
                            <img
                              className="h-10 w-10 rounded object-cover"
                              src={product.images[0].url}
                              alt=""
                            loading="lazy" decoding="async" />
                          ) : (
                            <div
                              className="h-10 w-10 rounded bg-slate-100"
                              aria-hidden="true"
                            />
                          )}
                          <span>{product.name}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap p-4">
                        {formatPrice(product.price)}
                      </td>
                      <td className="whitespace-nowrap p-4">{product.sku}</td>
                      <td className="whitespace-nowrap p-4">
                        {product.countInStock ?? 0}
                        {product.isLowStock && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">
                            Low
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap p-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(product.isPublished)}
                          aria-label={`${
                            product.isPublished ? "Unpublish" : "Publish"
                          } ${product.name}`}
                          onClick={() => handleTogglePublished(product)}
                          disabled={updatingStatusId === product._id}
                          className="inline-flex items-center gap-2 rounded-full text-xs font-medium disabled:opacity-60"
                        >
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                              product.isPublished
                                ? "bg-green-600"
                                : "bg-slate-300"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                product.isPublished
                                  ? "translate-x-4"
                                  : "translate-x-0.5"
                              }`}
                            />
                          </span>
                          <span
                            className={
                              product.isPublished
                                ? "text-green-700"
                                : "text-amber-700"
                            }
                          >
                            {product.isPublished ? "Published" : "Draft"}
                          </span>
                        </button>
                      </td>
                      <td className="flex gap-2 whitespace-nowrap p-4">
                        <Link to={`/admin/products/${product._id}/edit`}>
                          <Button variant="secondary">Edit</Button>
                        </Link>
                        <Button
                          type="button"
                          onClick={() => handleDelete(product)}
                          variant="destructive"
                          aria-label={`Delete ${product.name}`}
                          disabled={isDeleting}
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

export default AdminProductsManagement;
