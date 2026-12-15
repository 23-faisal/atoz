import { z } from "zod";

export const couponCodeSchema = z.object({
  code: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Coupon code is required"
          : "Coupon code must be a string",
    })
    .trim()
    .min(1, "Coupon code is required")
    .max(40, "Coupon code is too long"),
});

export default couponCodeSchema;
