import { Link } from "react-router-dom";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMyOrders } from "@/hooks/useOrders";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const statusStyles = {
  pending: "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  shipped: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const MyOrders = () => {
  const {
    data: orders = [],
    isPending,
    isError,
    error,
    refetch,
  } = useMyOrders();

  if (isPending) {
    return <Loader message="Loading your orders…" />;
  }

  if (isError) {
    return (
      <ErrorState
        message={error?.message || "Could not load your orders"}
        onRetry={refetch}
      />
    );
  }

  if (orders.length === 0) {
    return <EmptyState message="You have not placed any orders yet." />;
  }

  return (
    <div>
      <h2 className="mb-6 text-xl font-bold sm:text-2xl">My Orders</h2>

      <Table>
        <TableCaption>Your orders are right here</TableCaption>
        <TableHeader className="bg-slate-200">
          <TableRow className="rounded-xl">
            <TableHead className="w-[100px]">Image</TableHead>
            <TableHead>Order ID</TableHead>
            <TableHead>Created At</TableHead>
            <TableHead>Shipping Address</TableHead>
            <TableHead>Items</TableHead>
            <TableHead>Total</TableHead>
            <TableHead className="text-right">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const status = order.status ?? "pending";

            return (
              <TableRow key={order._id}>
                <TableCell className="font-medium">
                  {order.items?.[0]?.image ? (
                    <img
                      src={order.items[0].image}
                      alt={order.items[0].name}
                      className="h-16 w-16 rounded object-cover"
                    loading="lazy" decoding="async" />
                  ) : (
                    <div
                      className="h-16 w-16 rounded bg-slate-100"
                      aria-hidden="true"
                    />
                  )}
                </TableCell>
                <TableCell className="font-medium">
                  <Link
                    className="text-blue-700 underline"
                    to={`/orders/${order._id}/confirmation`}
                  >
                    #{order._id}
                  </Link>
                </TableCell>
                <TableCell className="font-medium">
                  {new Date(order.createdAt).toLocaleDateString()}
                </TableCell>
                <TableCell className="font-medium">
                  {order.shippingAddress?.city ?? "N/A"}
                </TableCell>
                <TableCell className="font-medium">
                  {order.items?.length ?? 0}
                </TableCell>
                <TableCell className="font-medium">
                  {formatPrice(order.totalPrice)}
                </TableCell>
                <TableCell className="text-right">
                  <span
                    className={`rounded-full px-2 py-1 text-xs sm:text-sm ${
                      statusStyles[status] ?? statusStyles.pending
                    }`}
                  >
                    {status}
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default MyOrders;
