import Coupon from "../../models/coupon.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { sendSuccess } from "../../utils/response.js";
import createCouponSchema from "../../validator/coupon.validator.js";

/**
 * POST /api/admin/coupons
 *
 * Creates a coupon. Codes are normalized to uppercase by the validator, and
 * duplicate codes conflict through the unique index.
 */
const createCoupon = async (req, res, next) => {
  try {
    const parsed = createCouponSchema.parse(req.body);
    const coupon = await Coupon.create(parsed);

    return sendSuccess(res, {
      status: 201,
      message: "Coupon created successfully",
      data: { coupon },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default createCoupon;
