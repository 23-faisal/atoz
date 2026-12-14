import { api } from "@/lib/api.js";

/**
 * Order API calls. Every request is authenticated with the session cookie or
 * bearer token handled by the shared client.
 */

export const createOrder = (payload) => api.post("/orders", payload);

export const getMyOrders = () => api.get("/orders");
