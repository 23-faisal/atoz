import { z } from "zod";

export const updateUserRoleSchema = z.object({
  role: z.enum(["customer", "admin"], {
    required_error: "Role is required",
    invalid_type_error: "Role must be customer or admin",
  }),
});

export default updateUserRoleSchema;
