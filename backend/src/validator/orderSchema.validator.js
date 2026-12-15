import { z } from "zod";

export const createOrderSchema = z.object({
  shippingAddress: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    phone: z.string().trim().min(1, "Phone number is required"),
    address: z.string().trim().min(1, "Address is required"),
    city: z.string().trim().min(1, "City is required"),
    postalCode: z.string().trim().optional(),
    country: z.string().trim().min(1).optional(),
  }),
  payment: z
    .object({
      method: z.enum(["cod", "sslcommerz"]).optional(),
    })
    .optional(),
  couponCode: z
    .string()
    .trim()
    .max(40, "Coupon code is too long")
    .optional()
    .transform((value) => value || undefined),
});

export default createOrderSchema;
