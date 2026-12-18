import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { api } from "@/lib/api";
import {
  changePassword,
  forgotPassword,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from "@/api/users";

beforeEach(() => {
  Object.values(api).forEach((method) => method.mockReset());
});

describe("user API", () => {
  it("posts both passwords to the change-password endpoint", () => {
    changePassword({
      currentPassword: "secret123",
      newPassword: "new-secret-123",
    });

    expect(api.post).toHaveBeenCalledWith("/users/password", {
      currentPassword: "secret123",
      newPassword: "new-secret-123",
    });
  });
});

describe("email verification and password reset API", () => {
  it("posts a token to verify an email", () => {
    verifyEmail("verify-token");

    expect(api.post).toHaveBeenCalledWith("/users/verify-email", {
      token: "verify-token",
    });
  });

  it("requests a fresh verification email", () => {
    resendVerificationEmail();

    expect(api.post).toHaveBeenCalledWith("/users/resend-verification");
  });

  it("requests a password reset by email", () => {
    forgotPassword("user@example.com");

    expect(api.post).toHaveBeenCalledWith("/users/forgot-password", {
      email: "user@example.com",
    });
  });

  it("posts the reset token and new password", () => {
    resetPassword({ token: "reset-token", newPassword: "new-secret-123" });

    expect(api.post).toHaveBeenCalledWith("/users/reset-password", {
      token: "reset-token",
      newPassword: "new-secret-123",
    });
  });
});
