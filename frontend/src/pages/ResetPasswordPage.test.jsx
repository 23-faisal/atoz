import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { resetPasswordMock } = vi.hoisted(() => ({
  resetPasswordMock: vi.fn(),
}));

vi.mock("@/api/users", () => ({
  resetPassword: resetPasswordMock,
}));

import ResetPasswordPage from "@/pages/ResetPasswordPage";

const renderPage = (entry = "/reset-password?token=reset-token") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/forgot-password" element={<div>Forgot page</div>} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

const submitPasswords = ({
  newPassword = "new-secret-123",
  confirmPassword = "new-secret-123",
} = {}) => {
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: newPassword },
  });
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: confirmPassword },
  });
  fireEvent.click(screen.getByRole("button", { name: /^reset password$/i }));
};

beforeEach(() => {
  resetPasswordMock.mockReset();
  resetPasswordMock.mockResolvedValue({
    success: true,
    message: "Password reset successfully",
  });
});

describe("ResetPasswordPage", () => {
  it("reads the token from the URL, submits the new password, and shows success", async () => {
    renderPage();
    submitPasswords();

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Password reset successfully"
    );
    expect(resetPasswordMock).toHaveBeenCalledWith({
      token: "reset-token",
      newPassword: "new-secret-123",
    });
    expect(screen.getByRole("link", { name: "Go to login" })).toHaveAttribute(
      "href",
      "/login"
    );
    expect(
      screen.queryByRole("button", { name: /^reset password$/i })
    ).not.toBeInTheDocument();
  });

  it("shows a loading state and falls back to the default success message", async () => {
    let resolveRequest;
    resetPasswordMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    renderPage();
    submitPasswords();

    await waitFor(() =>
      expect(resetPasswordMock).toHaveBeenCalledWith({
        token: "reset-token",
        newPassword: "new-secret-123",
      })
    );
    const button = screen.getByRole("button", { name: "Resetting..." });
    expect(button).toBeDisabled();

    resolveRequest({});

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Password reset successfully"
    );
  });

  it("validates mismatched and short passwords without calling the API", async () => {
    renderPage();
    submitPasswords({
      newPassword: "new-secret-123",
      confirmPassword: "different-123",
    });

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(resetPasswordMock).not.toHaveBeenCalled();

    submitPasswords({ newPassword: "123", confirmPassword: "123" });

    expect(
      await screen.findByText("New password must be at least 6 characters")
    ).toBeInTheDocument();
    expect(resetPasswordMock).not.toHaveBeenCalled();
  });

  it("requires both password fields", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^reset password$/i }));

    expect(
      await screen.findByText("New password is required")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Please confirm your new password")
    ).toBeInTheDocument();
    expect(resetPasswordMock).not.toHaveBeenCalled();
  });

  it("shows the server error and keeps the form available to retry", async () => {
    resetPasswordMock.mockRejectedValueOnce(
      new Error("Invalid or expired password reset token")
    );

    renderPage();
    submitPasswords();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid or expired password reset token"
    );
    expect(
      screen.getByRole("button", { name: /^reset password$/i })
    ).toBeEnabled();
  });

  it("shows a fallback error when the failure has no message", async () => {
    resetPasswordMock.mockRejectedValueOnce({});

    renderPage();
    submitPasswords();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to reset password. Please try again."
    );
  });

  it("explains a missing token and links to request a new reset link", () => {
    renderPage("/reset-password");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This password reset link is missing a token"
    );
    expect(
      screen.getByRole("link", { name: "Request a new reset link" })
    ).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(resetPasswordMock).not.toHaveBeenCalled();
  });
});
