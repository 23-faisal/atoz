import mongoose from "mongoose";
import Coupon from "../../models/coupon.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import { sendSuccess } from "../../utils/response.js";

/**
 * GET /api/admin/coupons/:id
 *
 * Fetches one coupon so the admin edit form can be loaded directly.
 */
const getCoupon = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw errorHandler(404, "Coupon not found");
    }

    const coupon = await Coupon.findById(req.params.id);

    if (!coupon) {
      throw errorHandler(404, "Coupon not found");
    }

    return sendSuccess(res, {
      message: "Coupon fetched successfully",
      data: { coupon },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default getCoupon;
