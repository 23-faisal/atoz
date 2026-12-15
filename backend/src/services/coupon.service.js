import Coupon from "../models/coupon.model.js";
import errorHandler from "../utils/errorHandler.js";

const roundCurrency = (value) => Math.round(value * 100) / 100;

/** Coupon codes are matched case-insensitively. */
export const normalizeCouponCode = (code) =>
  typeof code === "string" ? code.trim().toUpperCase() : "";

/**
 * Load a coupon by code. A blank code is treated as "no coupon".
 */
export const findCouponByCode = async (code) => {
  const normalized = normalizeCouponCode(code);

  if (!normalized) {
    return null;
  }

  return Coupon.findOne({ code: normalized });
};

/**
 * Throw a customer-facing error when a coupon may not be used for `subtotal`.
 */
export const assertCouponIsUsable = (coupon, subtotal, now = new Date()) => {
  if (!coupon) {
    throw errorHandler(400, "Invalid coupon code");
  }

  if (!coupon.isActive) {
    throw errorHandler(400, "This coupon is no longer active");
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= now.getTime()) {
    throw errorHandler(400, "This coupon has expired");
  }

  if (subtotal < (coupon.minOrderValue ?? 0)) {
    throw errorHandler(
      400,
      `This coupon requires a minimum order of ${coupon.minOrderValue}`
    );
  }

  return coupon;
};

/**
 * Discount in currency, never negative and never more than the subtotal.
 */
export const calculateCouponDiscount = (coupon, subtotal) => {
  if (!coupon || subtotal <= 0) {
    return 0;
  }

  let discount =
    coupon.discountType === "percentage"
      ? subtotal * (coupon.value / 100)
      : coupon.value;

  if (coupon.discountType === "percentage" && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }

  return roundCurrency(Math.max(0, Math.min(discount, subtotal)));
};

/**
 * Validate a code against a server-computed subtotal.
 *
 * Used by both the preview endpoint and order creation so the customer sees
 * exactly the discount that is stored on the order.
 */
export const validateCouponForSubtotal = async ({ code, subtotal }) => {
  const coupon = await findCouponByCode(code);

  assertCouponIsUsable(coupon, subtotal);

  return { coupon, discount: calculateCouponDiscount(coupon, subtotal) };
};

export { roundCurrency };
