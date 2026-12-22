import { api } from "@/lib/api.js";

/**
 * Admin-only API calls.
 *
 * Every endpoint is protected by the backend's auth + admin middleware; these
 * helpers never decide permissions on the client.
 */

export const getAdminUsers = (query = {}) =>
  api.get("/admin/users", { query });

export const getAdminMetrics = () => api.get("/admin/metrics");

export const getAdminAuditLogs = (query = {}) =>
  api.get("/admin/audit-logs", { query });

export const getAdminCoupons = (query = {}) =>
  api.get("/admin/coupons", { query });

export const getAdminCoupon = (couponId) =>
  api.get(`/admin/coupons/${couponId}`);

export const createAdminCoupon = (coupon) =>
  api.post("/admin/coupons", coupon);

export const updateAdminCoupon = (couponId, coupon) =>
  api.patch(`/admin/coupons/${couponId}`, coupon);

export const deleteAdminCoupon = (couponId) =>
  api.delete(`/admin/coupons/${couponId}`);

export const updateAdminUserRole = (userId, role) =>
  api.patch(`/admin/users/${userId}/role`, { role });

export const deleteAdminUser = (userId) =>
  api.delete(`/admin/users/${userId}`);

export const getAdminProducts = (query = {}) =>
  api.get("/admin/products", { query });

export const getAdminProduct = (productId) =>
  api.get(`/admin/products/${productId}`);

export const updateAdminProductStatus = (productId, isPublished) =>
  api.patch(`/admin/products/${productId}/status`, { isPublished });

export const createAdminProduct = (product) =>
  api.post("/products/create-product", product);

export const updateAdminProduct = (productId, product) =>
  api.put(`/products/edit-product/${productId}`, product);

export const deleteAdminProduct = (productId) =>
  api.delete(`/products/delete-product/${productId}`);

export const uploadAdminImage = (file) => {
  const formData = new FormData();
  formData.append("image", file);

  return api.post("/admin/uploads/image", formData);
};
