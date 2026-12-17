import mongoose from "mongoose";
import Coupon from "../../models/coupon.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import { sendSuccess } from "../../utils/response.js";

/**
 * DELETE /api/admin/coupons/:id
 *
 * Permanently removes a coupon. Existing orders keep their stored coupon code
 * and discount totals, so historical orders are unaffected.
 */
const deleteCoupon = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw errorHandler(404, "Coupon not found");
    }

    const coupon = await Coupon.findByIdAndDelete(req.params.id);

    if (!coupon) {
      throw errorHandler(404, "Coupon not found");
    }

    return sendSuccess(res, {
      message: "Coupon deleted successfully",
      data: { coupon: { _id: coupon._id } },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default deleteCoupon;
