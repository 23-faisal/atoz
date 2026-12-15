import { z } from "zod";

export const updateUserRoleSchema = z.object({
  role: z.enum(["customer", "admin"], {
    error: (issue) =>
      issue.input === undefined
        ? "Role is required"
        : "Role must be customer or admin",
  }),
});

export default updateUserRoleSchema;
