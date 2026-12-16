import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterPage from "@/pages/RegisterPage";
import useAuthStore from "@/store/authStore";

const initialState = useAuthStore.getState();

const renderRegister = () =>
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<div>Home page</div>} />
      </Routes>
    </MemoryRouter>
  );

const submitRegistration = ({
  name = "Test User",
  email = "test@example.com",
  password = "secret123",
} = {}) => {
  fireEvent.change(screen.getByPlaceholderText("Enter your name"), {
    target: { value: name },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter your password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: /register/i }));
};

beforeEach(() => {
  useAuthStore.setState(initialState, true);
});

describe("RegisterPage", () => {
  it("submits the mapped name field and redirects home", async () => {
    const registerMock = vi.fn().mockResolvedValue({});
    useAuthStore.setState({ register: registerMock });

    renderRegister();
    submitRegistration();

    await waitFor(() =>
      expect(registerMock).toHaveBeenCalledWith({
        name: "Test User",
        email: "test@example.com",
        password: "secret123",
      })
    );
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("shows the server error when the email already exists", async () => {
    const registerMock = vi.fn().mockImplementation(async () => {
      useAuthStore.setState({ error: "User already exists" });
      throw new Error("User already exists");
    });
    useAuthStore.setState({ register: registerMock });

    renderRegister();
    submitRegistration();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "User already exists"
    );
    expect(screen.queryByText("Home page")).not.toBeInTheDocument();
  });

  it("blocks submission when the password is too short", async () => {
    const registerMock = vi.fn();
    useAuthStore.setState({ register: registerMock });

    renderRegister();
    submitRegistration({ password: "123" });

    expect(
      await screen.findByText("Password must be at least 6 characters")
    ).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it("labels every field and the password toggle", () => {
    renderRegister();

    expect(screen.getByLabelText("Name")).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));

    expect(password).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide password" })
    ).toHaveAttribute("aria-pressed", "true");
  });
});
