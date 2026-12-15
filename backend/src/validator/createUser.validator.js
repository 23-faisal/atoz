import { z } from "zod";

export const createUserSchema = z.object({
  name: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Name is required"
          : "Name must be a string",
    })
    .trim()
    .min(3, "Name must be at least 3 characters"),
  email: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Email is required"
          : "Email must be a string",
    })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  password: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Password is required"
          : "Password must be a string",
    })
    .min(6, "Password must be at least 6 characters"),
  role: z
    .enum(["customer", "admin"], { error: "Role must be customer or admin" })
    .optional()
    .default("customer"),
});

export default createUserSchema;
