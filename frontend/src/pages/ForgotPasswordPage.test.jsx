import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { forgotPasswordMock } = vi.hoisted(() => ({
  forgotPasswordMock: vi.fn(),
}));

vi.mock("@/api/users", () => ({
  forgotPassword: forgotPasswordMock,
}));

import ForgotPasswordPage from "@/pages/ForgotPasswordPage";

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/forgot-password"]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

const submitEmail = (email) => {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole("button", { name: /send reset link/i }));
};

beforeEach(() => {
  forgotPasswordMock.mockReset();
  forgotPasswordMock.mockResolvedValue({
    success: true,
    message:
      "If an account exists for that email, a password reset link has been sent",
  });
});

describe("ForgotPasswordPage", () => {
  it("submits the email and shows the generic success message", async () => {
    renderPage();
    submitEmail("ayesha@example.com");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "If an account exists for that email, a password reset link has been sent"
    );
    expect(forgotPasswordMock).toHaveBeenCalledWith("ayesha@example.com");
  });

  it("shows a loading state and falls back to the default success message", async () => {
    let resolveRequest;
    forgotPasswordMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    renderPage();
    submitEmail("ayesha@example.com");

    await waitFor(() =>
      expect(forgotPasswordMock).toHaveBeenCalledWith("ayesha@example.com")
    );
    const button = screen.getByRole("button", { name: "Sending..." });
    expect(button).toBeDisabled();

    resolveRequest({});

    expect(await screen.findByRole("status")).toHaveTextContent(
      "If an account exists for that email, a password reset link has been sent"
    );
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("validates the email without calling the API", async () => {
    renderPage();
    submitEmail("not-an-email");

    expect(
      await screen.findByText("Enter a valid email address")
    ).toBeInTheDocument();
    expect(forgotPasswordMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send reset link/i }));

    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(forgotPasswordMock).not.toHaveBeenCalled();
  });

  it("shows the server error when the request fails", async () => {
    forgotPasswordMock.mockRejectedValueOnce(new Error("Too many requests"));

    renderPage();
    submitEmail("ayesha@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many requests"
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows a fallback error when the failure has no message", async () => {
    forgotPasswordMock.mockRejectedValueOnce({});

    renderPage();
    submitEmail("ayesha@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to send reset link. Please try again."
    );
  });

  it("links back to the login page", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login"
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
  });
});
