import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createOrder,
  getAllOrders,
  getMyOrders,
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
