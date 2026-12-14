import { useMutation } from "@tanstack/react-query";
import { createPaymentSession } from "@/api/payments.js";

/**
 * Start an SSLCommerz hosted checkout for a stored order.
 *
 * The response contains the gateway URL the browser must be redirected to.
 */
export const useCreatePaymentSession = () =>
  useMutation({
    mutationFn: (orderId) => createPaymentSession(orderId),
  });
