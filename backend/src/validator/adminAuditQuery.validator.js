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

const optionalObjectId = z.preprocess(
  (value) => {
    if (value === "" || value === undefined || value === null) {
      return undefined;
    }

    return value;
  },
  z
    .string({ error: "Admin must be a valid user id" })
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, "Admin must be a valid user id")
    .optional(),
);

const optionalDate = z.preprocess(
  (value) => {
    if (value === "" || value === undefined || value === null) {
      return undefined;
    }

    if (value instanceof Date) {
      return value;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed;
  },
  z.date({ error: "Date filters must be valid dates" }).optional(),
);

export const adminAuditQuerySchema = z
  .object({
    page: optionalPositiveInt(Number.MAX_SAFE_INTEGER),
    pageSize: optionalPositiveInt(100),
    limit: optionalPositiveInt(100),
    admin: optionalObjectId,
    from: optionalDate,
    to: optionalDate,
  })
  .refine(
    (query) => !(query.from && query.to && query.from > query.to),
    { message: "from must be before to", path: ["from"] },
  );

export default adminAuditQuerySchema;
