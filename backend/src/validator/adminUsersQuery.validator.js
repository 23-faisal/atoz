import { z } from "zod";

/**
 * Query values arrive as strings. Empty values are treated as "not provided"
 * so `?page=` behaves like an omitted parameter; anything else must be a
 * positive integer.
 */
const optionalPositiveInt = (max) =>
  z.preprocess(
    (value) => {
      if (value === "" || value === undefined || value === null) {
        return undefined;
      }

      return Number(value);
    },
    z
      .number({
        invalid_type_error: "Pagination values must be numbers",
      })
      .int("Pagination values must be whole numbers")
      .positive("Pagination values must be positive")
      .max(max, `Pagination values cannot exceed ${max}`)
      .optional()
  );

export const adminUsersQuerySchema = z.object({
  page: optionalPositiveInt(Number.MAX_SAFE_INTEGER),
  pageSize: optionalPositiveInt(100),
  // `limit` is accepted for older clients; `pageSize` wins when both are sent.
  limit: optionalPositiveInt(100),
  role: z
    .enum(["customer", "admin"], {
      invalid_type_error: "Role must be customer or admin",
    })
    .optional(),
  search: z
    .string({ invalid_type_error: "Search must be text" })
    .trim()
    .max(100, "Search cannot exceed 100 characters")
    .optional(),
});

export default adminUsersQuerySchema;
