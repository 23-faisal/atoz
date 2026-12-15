import { api } from "@/lib/api.js";

/**
 * Preview a coupon against the signed-in customer's cart.
 *
 * The backend recomputes the subtotal from catalogue prices, so the response
 * is the only source of truth for the discount and total.
 */
export const validateCoupon = (code) =>
  api.post("/coupons/validate", { code });
