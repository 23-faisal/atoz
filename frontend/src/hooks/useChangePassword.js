import { useMutation } from "@tanstack/react-query";
import { changePassword } from "@/api/users.js";

/**
 * Rotate the signed-in customer's password.
 *
 * The backend revokes the customer's other refresh sessions, so the mutation
 * only needs to report success or the server's error message.
 */
export const useChangePassword = () =>
  useMutation({
    mutationFn: (values) => changePassword(values),
  });
