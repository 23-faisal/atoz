import { useMutation, useQuery } from "@tanstack/react-query";
import { createOrder, getMyOrders } from "@/api/orders.js";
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
