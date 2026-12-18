import { api } from "@/lib/api.js";

/**
 * Account calls. The signed-in user is always taken from the request
 * credentials by the backend; these helpers never send a user id.
 */

export const changePassword = ({ currentPassword, newPassword }) =>
  api.post("/users/password", { currentPassword, newPassword });

export const verifyEmail = (token) => api.post("/users/verify-email", { token });

export const resendVerificationEmail = () =>
  api.post("/users/resend-verification");

export const forgotPassword = (email) =>
  api.post("/users/forgot-password", { email });

export const resetPassword = ({ token, newPassword }) =>
  api.post("/users/reset-password", { token, newPassword });
