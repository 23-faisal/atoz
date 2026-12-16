import { api } from "@/lib/api.js";

/**
 * Account calls. The signed-in user is always taken from the request
 * credentials by the backend; these helpers never send a user id.
 */

export const changePassword = ({ currentPassword, newPassword }) =>
  api.post("/users/password", { currentPassword, newPassword });
