import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/pages/LoginPage";
import useAuthStore from "@/store/authStore";

const initialState = useAuthStore.getState();

const renderLogin = (initialEntries = ["/login"]) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Home page</div>} />
        <Route path="/profile" element={<div>Profile page</div>} />
      </Routes>
    </MemoryRouter>
  );

const submitLogin = ({
  email = "user@example.com",
  password = "secret123",
} = {}) => {
  fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter your password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: /log in/i }));
};

beforeEach(() => {
  useAuthStore.setState(initialState, true);
});

describe("LoginPage", () => {
  it("submits credentials and redirects home on success", async () => {
    const loginMock = vi.fn().mockResolvedValue({});
    useAuthStore.setState({ login: loginMock });

    renderLogin();
    submitLogin();

    await waitFor(() =>
      expect(loginMock).toHaveBeenCalledWith({
        email: "user@example.com",
        password: "secret123",
      })
    );
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("returns to the page the user originally requested", async () => {
    const loginMock = vi.fn().mockResolvedValue({});
    useAuthStore.setState({ login: loginMock });

    renderLogin([
      {
        pathname: "/login",
        state: { from: { pathname: "/profile", search: "", hash: "" } },
      },
    ]);
    submitLogin();

    expect(await screen.findByText("Profile page")).toBeInTheDocument();
  });

  it("shows the server error when credentials are rejected", async () => {
    const loginMock = vi.fn().mockImplementation(async () => {
      useAuthStore.setState({ error: "Invalid email or password" });
      throw new Error("Invalid email or password");
    });
    useAuthStore.setState({ login: loginMock });

    renderLogin();
    submitLogin({ password: "wrong-password" });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password"
    );
    expect(screen.queryByText("Home page")).not.toBeInTheDocument();
  });

  it("blocks submission when the password is too short", async () => {
    const loginMock = vi.fn();
    useAuthStore.setState({ login: loginMock });

    renderLogin();
    submitLogin({ password: "123" });

    expect(
      await screen.findByText("Password must be at least 6 characters")
    ).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });


  it("explains an expired session once", () => {
    useAuthStore.setState({ sessionExpired: true });

    renderLogin();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Your session expired. Please sign in again."
    );
  });

  it("does not show the expiry notice on a normal visit", () => {
    renderLogin();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("links to the forgot-password page", () => {
    renderLogin();

    expect(
      screen.getByRole("link", { name: "Forgot password?" })
    ).toHaveAttribute("href", "/forgot-password");
  });

  it("labels the credential fields and the password toggle", () => {
    renderLogin();

    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");

    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);

    expect(password).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide password" })
    ).toHaveAttribute("aria-pressed", "true");
  });
});
