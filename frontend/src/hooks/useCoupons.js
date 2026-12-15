import { useMutation } from "@tanstack/react-query";
import { validateCoupon } from "@/api/coupons.js";

/**
 * Validate a coupon code before checkout. The mutation resolves with the
 * server-computed subtotal, discount, and total.
 */
export const useValidateCoupon = () =>
  useMutation({
    mutationFn: (code) => validateCoupon(code),
  });
