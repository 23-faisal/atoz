import { z } from "zod";

export const productStatusSchema = z.object({
  isPublished: z.boolean({ error: "isPublished must be true or false" }),
});

export default productStatusSchema;
