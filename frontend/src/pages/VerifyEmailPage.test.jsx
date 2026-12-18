import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyEmailMock } = vi.hoisted(() => ({
  verifyEmailMock: vi.fn(),
}));

vi.mock("@/api/users", () => ({
  verifyEmail: verifyEmailMock,
}));

import VerifyEmailPage from "@/pages/VerifyEmailPage";

const renderPage = (entry = "/verify-email?token=verify-token", options = {}) => {
  const tree = (
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

  return render(options.strict ? <StrictMode>{tree}</StrictMode> : tree);
};

beforeEach(() => {
  verifyEmailMock.mockReset();
  verifyEmailMock.mockResolvedValue({
    success: true,
    message: "Email verified successfully",
  });
});

describe("VerifyEmailPage", () => {
  it("reads the token from the URL, verifies it, and shows success", async () => {
    let resolveRequest;
    verifyEmailMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Verifying your email..."
    );
    expect(verifyEmailMock).toHaveBeenCalledWith("verify-token");

    resolveRequest({ success: true, message: "Email verified successfully" });

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Email verified successfully"
      )
    );
    expect(screen.getByRole("link", { name: "Go to login" })).toHaveAttribute(
      "href",
      "/login"
    );
  });

  it("verifies only once under StrictMode and uses the default message", async () => {
    verifyEmailMock.mockResolvedValueOnce({});

    renderPage("/verify-email?token=verify-token", { strict: true });

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Email verified successfully"
      )
    );
    expect(verifyEmailMock).toHaveBeenCalledTimes(1);
  });

  it("shows the server error for an invalid or expired token", async () => {
    verifyEmailMock.mockRejectedValueOnce(
      new Error("Invalid or expired verification token")
    );

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid or expired verification token"
    );
    expect(screen.getByRole("link", { name: "Go to login" })).toHaveAttribute(
      "href",
      "/login"
    );
  });

  it("shows a fallback error when the failure has no message", async () => {
    verifyEmailMock.mockRejectedValueOnce({});

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to verify email. Please try again."
    );
  });

  it("explains a missing token without calling the API", () => {
    renderPage("/verify-email");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This verification link is missing a token"
    );
    expect(verifyEmailMock).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Go to login" })).toHaveAttribute(
      "href",
      "/login"
    );
  });
});
