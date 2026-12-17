import { api } from "@/lib/api.js";

/**
 * Order API calls. Every request is authenticated with the session cookie or
 * bearer token handled by the shared client.
 */

export const createOrder = (payload) => api.post("/orders", payload);

export const getMyOrders = () => api.get("/orders");

export const getOrder = (orderId) => api.get(`/orders/${orderId}`);

export const getAllOrders = () => api.get("/orders/admin/all");

export const updateOrderStatus = (orderId, status) =>
  api.patch(`/orders/${orderId}/status`, { status });

export const cancelOrder = (orderId) =>
  api.patch(`/orders/${orderId}/cancel`);

export const refundOrder = (orderId) =>
  api.patch(`/orders/${orderId}/refund`);
