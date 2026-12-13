import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import ProtectedRoute from "@/components/Common/ProtectedRoute";
import useAuthStore from "@/store/authStore";

const customer = {
  _id: "user-1",
  name: "Customer",
  email: "customer@example.com",
  role: "user",
};

const admin = {
  _id: "admin-1",
  name: "Admin",
  email: "admin@example.com",
  role: "admin",
};

const resetStore = () => {
  useAuthStore.setState({
    user: null,
    loading: false,
    initialized: false,
    error: null,
  });
};

beforeEach(resetStore);

const renderProfileRoute = () =>
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<div>Profile page</div>} />
        </Route>
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

const renderAdminRoute = () =>
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route element={<ProtectedRoute requireAdmin />}>
          <Route path="/admin" element={<div>Admin dashboard</div>} />
        </Route>
        <Route path="/" element={<div>Home page</div>} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

describe("ProtectedRoute", () => {
  it("shows a loading state until the session is initialized", () => {
    useAuthStore.setState({ initialized: false, loading: true });

    renderProfileRoute();

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByText("Profile page")).not.toBeInTheDocument();
  });

  it("redirects logged-out visitors to the login page", () => {
    useAuthStore.setState({ initialized: true, loading: false, user: null });

    renderProfileRoute();

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("renders protected content for any authenticated user", () => {
    useAuthStore.setState({
      initialized: true,
      loading: false,
      user: customer,
    });

    renderProfileRoute();

    expect(screen.getByText("Profile page")).toBeInTheDocument();
  });

  it("redirects logged-out visitors away from admin routes", () => {
    useAuthStore.setState({ initialized: true, loading: false, user: null });

    renderAdminRoute();

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("redirects authenticated non-admins to the home page", () => {
    useAuthStore.setState({
      initialized: true,
      loading: false,
      user: customer,
    });

    renderAdminRoute();

    expect(screen.getByText("Home page")).toBeInTheDocument();
    expect(screen.queryByText("Admin dashboard")).not.toBeInTheDocument();
  });

  it("renders admin routes for administrators", () => {
    useAuthStore.setState({
      initialized: true,
      loading: false,
      user: admin,
    });

    renderAdminRoute();

    expect(screen.getByText("Admin dashboard")).toBeInTheDocument();
  });
});
