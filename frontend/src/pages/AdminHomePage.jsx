import { Link } from "react-router-dom";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import { useAdminMetrics } from "@/hooks/useAdminMetrics";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const statusStyles = {
  pending: "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  shipped: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const AdminHomePage = () => {
  const { data, isPending, isError, error, refetch } = useAdminMetrics();

  const metrics = data ?? {
    revenue: 0,
    orderCount: 0,
    productCount: 0,
    userCount: 0,
    recentOrders: [],
  };

  return (
    <div className="mx-auto max-w-7xl p-2 md:p-6">
      <h1 className="mb-6 text-2xl font-bold md:text-3xl">Admin Dashboard</h1>

      {isPending && <Loader message="Loading dashboard…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load the dashboard"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && (
        <>
          <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-white p-4 shadow-md">
              <h2 className="text-xl font-semibold">Revenue</h2>
              <p className="text-2xl text-teal-600">
                {formatPrice(metrics.revenue)}
              </p>
              <p className="text-sm text-slate-500">
                Cancelled orders excluded
              </p>
            </div>

            <div className="rounded-lg bg-white p-4 shadow-md">
              <h2 className="text-xl font-semibold">Total Orders</h2>
              <p className="text-2xl text-teal-600">{metrics.orderCount}</p>
              <Link
                to="/admin/orders"
                className="text-blue-700 transition-all duration-300 hover:underline"
              >
                Manage Orders
              </Link>
            </div>

            <div className="rounded-lg bg-white p-4 shadow-md">
              <h2 className="text-xl font-semibold">Total Products</h2>
              <p className="text-2xl text-teal-600">{metrics.productCount}</p>
              <Link
                to="/admin/products"
                className="text-blue-700 transition-all duration-300 hover:underline"
              >
                Manage Products
              </Link>
            </div>

            <div className="rounded-lg bg-white p-4 shadow-md">
              <h2 className="text-xl font-semibold">Total Users</h2>
              <p className="text-2xl text-teal-600">{metrics.userCount}</p>
              <Link
                to="/admin/users"
                className="text-blue-700 transition-all duration-300 hover:underline"
              >
                Manage Users
              </Link>
            </div>
          </div>

          <div className="mt-5">
            <h2 className="mb-2 text-2xl font-bold">Recent Orders</h2>

            {metrics.recentOrders.length === 0 ? (
              <EmptyState message="No recent orders yet." />
            ) : (
              <div className="overflow-x-auto rounded-md md:rounded-lg">
                <table className="min-w-full text-left text-slate-600">
                  <caption className="sr-only">Recent orders</caption>
                  <thead className="bg-gray-100 text-xs uppercase text-gray-700">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Order ID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Customer
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Total Price
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.recentOrders.map((order) => {
                      const status = order.status ?? "pending";

                      return (
                        <tr key={order._id} className="border-b">
                          <td className="px-4 py-3">#{order._id}</td>
                          <td className="px-4 py-3">
                            <p className="font-medium">
                              {order.user?.name ?? "Unknown customer"}
                            </p>
                            {order.user?.email && (
                              <p className="text-sm text-slate-600">
                                {order.user.email}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {formatPrice(order.totalPrice)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-1 text-xs ${
                                statusStyles[status] ?? statusStyles.pending
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AdminHomePage;
