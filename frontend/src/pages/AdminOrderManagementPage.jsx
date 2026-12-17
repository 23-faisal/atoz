import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  useAllOrders,
  useRefundOrder,
  useUpdateOrderStatus,
} from "@/hooks/useOrders";

const ALLOWED_STATUS_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const statusStyles = {
  pending: "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  shipped: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const actionLabels = {
  processing: "Start processing",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
};

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const AdminOrderManagementPage = () => {
  const { data: orders = [], isPending, isError, error, refetch } =
    useAllOrders();
  const { mutateAsync } = useUpdateOrderStatus();
  const refund = useRefundOrder();
  const [updatingId, setUpdatingId] = useState(null);
  const [refundingId, setRefundingId] = useState(null);

  const handleRefund = async (orderId) => {
    setRefundingId(orderId);

    try {
      await refund.mutateAsync(orderId);
      toast.success(`Order #${orderId} marked as refunded`);
    } catch (err) {
      toast.error(err?.message || "Could not record the refund");
    } finally {
      setRefundingId(null);
    }
  };

  const handleStatusChange = async (orderId, status) => {
    setUpdatingId(orderId);

    try {
      await mutateAsync({ orderId, status });
      toast.success(`Order #${orderId} is now ${status}`);
    } catch (err) {
      toast.error(err?.message || "Could not update the order status");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-6">
      <h1 className="mb-6 text-2xl font-bold md:text-3xl">
        Order Management
      </h1>

      {isPending && <Loader message="Loading orders…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load orders"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && orders.length === 0 && (
        <EmptyState message="No orders found." />
      )}

      {!isPending && !isError && orders.length > 0 && (
        <div className="overflow-x-auto rounded-md md:rounded-lg">
          <table className="min-w-full text-left text-slate-500">
            <caption className="sr-only">
              Orders with customer, status, and available actions
            </caption>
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
                <th scope="col" className="px-4 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const status = order.status ?? "pending";
                const nextStatuses =
                  ALLOWED_STATUS_TRANSITIONS[status] ?? [];
                const isUpdating = updatingId === order._id;
                const needsRefund = Boolean(order.payment?.needsRefund);

                return (
                  <tr key={order._id} className="border-b">
                    <td className="px-4 py-2">#{order._id}</td>
                    <td className="px-4 py-2">
                      <p className="font-medium">
                        {order.user?.name ?? "Unknown customer"}
                      </p>
                      {order.user?.email && (
                        <p className="text-sm text-slate-400">
                          {order.user.email}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {formatPrice(order.totalPrice)}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs sm:text-sm ${
                          statusStyles[status] ?? statusStyles.pending
                        }`}
                      >
                        {status}
                      </span>
                      {needsRefund && (
                        <span className="ml-2 rounded-full bg-red-100 px-2 py-1 text-xs text-red-700">
                          Refund needed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {nextStatuses.length === 0 && !needsRefund ? (
                        <span className="text-slate-400">No actions</span>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {needsRefund && (
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={refundingId === order._id}
                              onClick={() => handleRefund(order._id)}
                            >
                              {refundingId === order._id
                                ? "Recording…"
                                : "Mark refunded"}
                            </Button>
                          )}
                          {nextStatuses.map((nextStatus) => (
                            <Button
                              key={nextStatus}
                              size="sm"
                              variant={
                                nextStatus === "cancelled"
                                  ? "destructive"
                                  : "outline"
                              }
                              disabled={isUpdating}
                              onClick={() =>
                                handleStatusChange(order._id, nextStatus)
                              }
                            >
                              {isUpdating
                                ? "Updating…"
                                : actionLabels[nextStatus] ?? nextStatus}
                            </Button>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminOrderManagementPage;
