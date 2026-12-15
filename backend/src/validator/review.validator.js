import { z } from "zod";

export const reviewSchema = z.object({
  rating: z
    .number({
      error: (issue) =>
        issue.input === undefined
          ? "Rating is required"
          : "Rating must be a number",
    })
    .int("Rating must be a whole number")
    .min(1, "Rating must be between 1 and 5")
    .max(5, "Rating must be between 1 and 5"),
  comment: z
    .string({ error: "Comment must be a string" })
    .trim()
    .max(1000, "Review comment cannot exceed 1000 characters")
    .optional(),
});

export default reviewSchema;
