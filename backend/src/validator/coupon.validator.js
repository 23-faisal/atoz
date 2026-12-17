import { z } from "zod";

const optionalDate = z.preprocess(
  (value) => {
    if (value === "" || value === undefined) {
      return undefined;
    }

    if (value === null) {
      return null;
    }

    if (value instanceof Date) {
      return value;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed;
  },
  z
    .date({ error: "Expiry must be a valid date" })
    .nullable()
    .optional(),
);

const couponFields = {
  code: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Coupon code is required"
          : "Coupon code must be a string",
    })
    .trim()
    .min(1, "Coupon code is required")
    .max(40, "Coupon code is too long")
    .transform((value) => value.toUpperCase()),
  discountType: z.enum(["percentage", "fixed"], {
    error: (issue) =>
      issue.input === undefined
        ? "Discount type is required"
        : "Discount type must be percentage or fixed",
  }),
  value: z
    .number({
      error: (issue) =>
        issue.input === undefined
          ? "Value is required"
          : "Value must be a number",
    })
    .min(0.01, "Value must be at least 0.01"),
  minOrderValue: z
    .number({ error: "Minimum order value must be a number" })
    .min(0, "Minimum order value cannot be negative")
    .optional(),
  maxDiscount: z
    .number({ error: "Maximum discount must be a number" })
    .min(0, "Maximum discount cannot be negative")
    .optional(),
  expiresAt: optionalDate,
  isActive: z.boolean({ error: "Active state must be true or false" }).optional(),
};

const assertPercentageCap = (coupon, ctx) => {
  if (coupon.discountType === "percentage" && coupon.value > 100) {
    ctx.addIssue({
      code: "custom",
      path: ["value"],
      message: "Percentage coupons cannot exceed 100",
    });
  }
};

export const createCouponSchema = z
  .object(couponFields)
  .superRefine(assertPercentageCap);

export const updateCouponSchema = z
  .object({
    code: couponFields.code.optional(),
    discountType: couponFields.discountType.optional(),
    value: couponFields.value.optional(),
    minOrderValue: couponFields.minOrderValue,
    maxDiscount: couponFields.maxDiscount,
    expiresAt: couponFields.expiresAt,
    isActive: couponFields.isActive,
  })
  .superRefine(assertPercentageCap);

export default createCouponSchema;
