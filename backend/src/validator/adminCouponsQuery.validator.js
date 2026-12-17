import { z } from "zod";

const optionalPositiveInt = (max) =>
  z.preprocess(
    (value) => {
      if (value === "" || value === undefined || value === null) {
        return undefined;
      }

      return Number(value);
    },
    z
      .number({ error: "Pagination values must be numbers" })
      .int("Pagination values must be whole numbers")
      .positive("Pagination values must be positive")
      .max(max, `Pagination values cannot exceed ${max}`)
      .optional(),
  );

const optionalBoolean = z.preprocess(
  (value) => {
    if (value === "" || value === undefined || value === null) {
      return undefined;
    }

    if (value === "true" || value === true) {
      return true;
    }

    if (value === "false" || value === false) {
      return false;
    }

    return value;
  },
  z.boolean({ error: "isActive must be true or false" }).optional(),
);

export const adminCouponsQuerySchema = z.object({
  page: optionalPositiveInt(Number.MAX_SAFE_INTEGER),
  pageSize: optionalPositiveInt(100),
  limit: optionalPositiveInt(100),
  search: z
    .string({ error: "Search must be text" })
    .trim()
    .max(100, "Search cannot exceed 100 characters")
    .optional(),
  isActive: optionalBoolean,
});

export default adminCouponsQuerySchema;
