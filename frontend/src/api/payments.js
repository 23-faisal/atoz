import { api } from "@/lib/api.js";

/**
 * Payment API calls.
 *
 * The backend creates the SSLCommerz session from the stored order, so the
 * client only ever sends an order id — never an amount.
 */

export const createPaymentSession = (orderId) =>
  api.post("/payments/session", { orderId });
