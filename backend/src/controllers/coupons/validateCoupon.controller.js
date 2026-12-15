import { buildCartItems } from "../../services/cart.service.js";
import {
  roundCurrency,
  validateCouponForSubtotal,
} from "../../services/coupon.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import couponCodeSchema from "../../validator/couponCode.validator.js";

/**
 * POST /api/coupons/validate
 *
 * Previews a coupon against the signed-in customer's cart. The subtotal comes
 * from the catalogue and the discount is computed on the server, so client
 * totals cannot influence the result.
 */
const validateCoupon = async (req, res, next) => {
  try {
    const { code } = couponCodeSchema.parse(req.body);
    const { itemsPrice } = await buildCartItems(req.user._id);
    const { coupon, discount } = await validateCouponForSubtotal({
      code,
      subtotal: itemsPrice,
    });

    return res.status(200).json({
      success: true,
      message: "Coupon applied",
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        value: coupon.value,
        minOrderValue: coupon.minOrderValue,
        maxDiscount: coupon.maxDiscount,
        expiresAt: coupon.expiresAt,
      },
      itemsPrice,
      discountAmount: discount,
      totalPrice: roundCurrency(itemsPrice - discount),
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default validateCoupon;
