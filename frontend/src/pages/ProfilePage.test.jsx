import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfilePage from "@/pages/ProfilePage";
import useAuthStore from "@/store/authStore";

vi.mock("@/pages/MyOrders", () => ({
  default: () => <div>My orders</div>,
}));

vi.mock("@/components/Profile/AddressBook", () => ({
  default: () => <div>Saved addresses</div>,
}));

vi.mock("@/components/Profile/ChangePassword", () => ({
  default: () => <div>Change password</div>,
}));

const initialState = useAuthStore.getState();

const customer = {
  _id: "user-1",
  name: "Test Customer",
  email: "customer@example.com",
  role: "user",
};

const renderProfile = () =>
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  useAuthStore.setState(initialState, true);
  useAuthStore.setState({
    user: customer,
    initialized: true,
    loading: false,
    error: null,
  });
});

describe("ProfilePage", () => {
  it("renders the authenticated user's details", () => {
    renderProfile();

    expect(
      screen.getByRole("heading", { name: "Test Customer" })
    ).toBeInTheDocument();
    expect(screen.getByText("customer@example.com")).toBeInTheDocument();
    expect(screen.getByText("My orders")).toBeInTheDocument();
    expect(screen.getByText("Saved addresses")).toBeInTheDocument();
    expect(screen.getByText("Change password")).toBeInTheDocument();
  });

  it("logs out and redirects to the login page", async () => {
    const logoutMock = vi.fn().mockResolvedValue();
    useAuthStore.setState({ logout: logoutMock });

    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: /^log out$/i }));

    await waitFor(() => expect(logoutMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("shows an error and stays on the page when logout fails", async () => {
    const logoutMock = vi
      .fn()
      .mockRejectedValue(new Error("Network request failed"));
    useAuthStore.setState({ logout: logoutMock });

    renderProfile();
    fireEvent.click(screen.getByRole("button", { name: /^log out$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Network request failed"
    );
    expect(screen.queryByText("Login page")).not.toBeInTheDocument();
  });

  it("logs out of all sessions and redirects to the login page", async () => {
    const logoutAllMock = vi.fn().mockResolvedValue();
    useAuthStore.setState({ logoutAll: logoutAllMock });

    renderProfile();
    fireEvent.click(
      screen.getByRole("button", { name: /log out of all sessions/i })
    );

    await waitFor(() => expect(logoutAllMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("shows loading and error states when logging out of all sessions fails", async () => {
    let rejectLogoutAll;
    const logoutAllMock = vi.fn(
      () =>
        new Promise((_resolve, reject) => {
          rejectLogoutAll = reject;
        })
    );
    useAuthStore.setState({ logoutAll: logoutAllMock });

    renderProfile();
    const button = screen.getByRole("button", {
      name: /log out of all sessions/i,
    });
    fireEvent.click(button);

    expect(
      await screen.findByRole("button", {
        name: /logging out of all sessions/i,
      })
    ).toBeDisabled();

    rejectLogoutAll(new Error("All-session logout failed"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "All-session logout failed"
    );
    expect(screen.queryByText("Login page")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /log out of all sessions/i })
    ).toBeEnabled();
  });
});
