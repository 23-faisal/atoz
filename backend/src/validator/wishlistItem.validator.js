import { z } from "zod";

export const wishlistItemSchema = z.object({
  productId: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Product id is required"
          : "Product id must be a string",
    })
    .trim()
    .min(1, "Product id is required"),
});

export default wishlistItemSchema;
