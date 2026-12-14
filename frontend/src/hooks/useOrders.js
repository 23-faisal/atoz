import { useMutation } from "@tanstack/react-query";
import { createOrder } from "@/api/orders.js";

/**
 * Create an order from the server-side cart.
 *
 * The backend recomputes prices and validates stock, so callers only send the
 * shipping address and payment intent. Errors surface directly to the form.
 */
export const useCreateOrder = () =>
  useMutation({
    mutationFn: createOrder,
  });
