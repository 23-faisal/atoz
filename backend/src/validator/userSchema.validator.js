import { z } from "zod";

export const registerSchema = z.object({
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
});

export const loginSchema = z.object({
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
    .min(1, "Password is required"),
});

export const verifyEmailSchema = z.object({
  token: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Verification token is required"
          : "Verification token must be a string",
    })
    .trim()
    .min(1, "Verification token is required")
    .max(256, "Invalid or expired verification token"),
});

export const forgotPasswordSchema = z.object({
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
});

export const resetPasswordSchema = z.object({
  token: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Password reset token is required"
          : "Password reset token must be a string",
    })
    .trim()
    .min(1, "Password reset token is required")
    .max(256, "Invalid or expired password reset token"),
  newPassword: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "New password is required"
          : "New password must be a string",
    })
    .min(6, "New password must be at least 6 characters"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({
        error: (issue) =>
          issue.input === undefined
            ? "Current password is required"
            : "Current password must be a string",
      })
      .min(1, "Current password is required"),
    newPassword: z
      .string({
        error: (issue) =>
          issue.input === undefined
            ? "New password is required"
            : "New password must be a string",
      })
      .min(6, "New password must be at least 6 characters"),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "New password must be different from the current password",
    path: ["newPassword"],
  });
