import { z } from "zod";

export const paymentSessionSchema = z.object({
  orderId: z
    .string({
      required_error: "Order id is required",
      invalid_type_error: "Order id must be a string",
    })
    .trim()
    .min(1, "Order id is required"),
});

export default paymentSessionSchema;
