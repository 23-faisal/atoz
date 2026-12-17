import mongoose from "mongoose";
import Coupon from "../../models/coupon.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import { sendSuccess } from "../../utils/response.js";
import {
  createCouponSchema,
  updateCouponSchema,
} from "../../validator/coupon.validator.js";

const FIELD_NAMES = [
  "code",
  "discountType",
  "value",
  "minOrderValue",
  "maxDiscount",
  "expiresAt",
  "isActive",
];

/**
 * PATCH /api/admin/coupons/:id
 *
 * Updates any subset of coupon fields. The existing coupon and incoming
 * changes are merged and re-validated as a whole, so changing only the type
 * cannot bypass the percentage cap.
 */
const updateCoupon = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw errorHandler(404, "Coupon not found");
    }

    const changes = updateCouponSchema.parse(req.body);
    const coupon = await Coupon.findById(req.params.id);

    if (!coupon) {
      throw errorHandler(404, "Coupon not found");
    }

    const mergedInput = {
      code: coupon.code,
      discountType: coupon.discountType,
      value: coupon.value,
      minOrderValue: coupon.minOrderValue,
      maxDiscount: coupon.maxDiscount,
      expiresAt: coupon.expiresAt ?? null,
      isActive: coupon.isActive,
    };

    FIELD_NAMES.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(changes, field)) {
        mergedInput[field] = changes[field];
      }
    });

    const parsed = createCouponSchema.parse(mergedInput);
    Object.assign(coupon, parsed);
    await coupon.save();

    return sendSuccess(res, {
      message: "Coupon updated successfully",
      data: { coupon },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default updateCoupon;
