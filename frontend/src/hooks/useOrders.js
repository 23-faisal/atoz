import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelOrder,
  createOrder,
  refundOrder,
  getAllOrders,
  getMyOrders,
  getOrder,
  updateOrderStatus,
} from "@/api/orders.js";
import { queryKeys } from "@/lib/queryClient.js";

/**
 * Create an order from the server-side cart.
 *
 * The backend recomputes prices and validates stock, so callers only send the
 * shipping address and payment intent. Errors surface directly to the form.
 */
export const useCreateOrder = () =>
  useMutation({
    mutationFn: (payload) => createOrder(payload),
  });

/**
 * Fetch the signed-in customer's orders, newest first.
 */
export const useMyOrders = () =>
  useQuery({
    queryKey: queryKeys.orders.all,
    queryFn: getMyOrders,
    select: (payload) => (Array.isArray(payload?.orders) ? payload.orders : []),
  });

/**
 * Fetch a single order belonging to the signed-in customer.
 *
 * Invalid, foreign, and missing ids all return 404, so the page can show one
 * "not found" state without leaking whether an order exists.
 */
export const useOrder = (orderId) =>
  useQuery({
    queryKey: queryKeys.orders.detail(orderId),
    queryFn: () => getOrder(orderId),
    select: (payload) => payload?.order ?? null,
    enabled: Boolean(orderId),
  });

/**
 * Fetch every order for the admin table.
 */
export const useAllOrders = () =>
  useQuery({
    queryKey: queryKeys.orders.adminAll,
    queryFn: getAllOrders,
    select: (payload) => (Array.isArray(payload?.orders) ? payload.orders : []),
  });

/**
 * Move an order to a new status and refresh the admin list.
 */
export const useUpdateOrderStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, status }) => updateOrderStatus(orderId, status),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.orders.adminAll,
      }),
  });
};

/**
 * Cancel one of the signed-in customer's pending, unpaid orders and refresh
 * the order list so the new status is visible immediately.
 */
export const useCancelOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId) => cancelOrder(orderId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.all }),
  });
};

/**
 * Record that an administrator has refunded a flagged payment and refresh the
 * admin order table.
 */
export const useRefundOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId) => refundOrder(orderId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.orders.adminAll,
      }),
  });
};
