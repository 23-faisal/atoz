import mongoose from "mongoose";

export const COUPON_TYPES = ["percentage", "fixed"];

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    discountType: {
      type: String,
      enum: COUPON_TYPES,
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: 0.01,
      validate: {
        validator(value) {
          return this.discountType !== "percentage" || value <= 100;
        },
        message: "Percentage coupons cannot exceed 100",
      },
    },
    // Smallest item subtotal the coupon may be applied to.
    minOrderValue: { type: Number, min: 0, default: 0 },
    // Optional cap for percentage coupons.
    maxDiscount: { type: Number, min: 0, default: 0 },
    // No expiry when omitted.
    expiresAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Admin coupon listing: newest-first globally and filtered by active state.
couponSchema.index({ createdAt: -1, _id: -1 });
couponSchema.index({ isActive: 1, createdAt: -1, _id: -1 });

const Coupon = mongoose.model("Coupon", couponSchema);

export default Coupon;
