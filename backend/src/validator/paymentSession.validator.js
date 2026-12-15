import { z } from "zod";

export const paymentSessionSchema = z.object({
  orderId: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Order id is required"
          : "Order id must be a string",
    })
    .trim()
    .min(1, "Order id is required"),
});

export default paymentSessionSchema;
