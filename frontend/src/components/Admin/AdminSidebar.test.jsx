import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { logoutMock } = vi.hoisted(() => ({ logoutMock: vi.fn() }));

vi.mock("@/store/authStore", () => ({
  default: (selector) => selector({ logout: logoutMock }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminSidebar from "@/components/Admin/AdminSidebar";
import { toast } from "sonner";

const renderSidebar = (entry = "/admin/users") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AdminSidebar />
    </MemoryRouter>
  );

const renderWithLoginRoute = (entry = "/admin/users") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/admin/*" element={<AdminSidebar />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  logoutMock.mockResolvedValue();
});

describe("AdminSidebar", () => {
  it("highlights the active section", () => {
    renderSidebar("/admin/products");

    expect(screen.getByRole("link", { name: /products/i })).toHaveClass(
      "bg-gray-700"
    );
    expect(screen.getByRole("link", { name: /users/i })).toHaveClass(
      "text-gray-300"
    );
  });

  it("highlights users on the users route", () => {
    renderSidebar("/admin/users");

    expect(screen.getByRole("link", { name: /users/i })).toHaveClass(
      "bg-gray-700"
    );
    expect(screen.getByRole("link", { name: /orders/i })).toHaveClass(
      "text-gray-300"
    );
  });

  it("highlights orders on the orders route", () => {
    renderSidebar("/admin/orders");

    expect(screen.getByRole("link", { name: /orders/i })).toHaveClass(
      "bg-gray-700"
    );
    expect(screen.getByRole("link", { name: /products/i })).toHaveClass(
      "text-gray-300"
    );
  });

  it("logs out through the store and redirects to login", async () => {
    renderWithLoginRoute();

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => expect(logoutMock).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Logged out successfully");
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("keeps the admin signed in and explains a failed logout", async () => {
    logoutMock.mockRejectedValue(new Error("Network request failed"));
    renderWithLoginRoute();

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Network request failed"
    );
    expect(screen.queryByText("Login page")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Logout" })).toBeEnabled();
  });

  it("opens the public storefront in a new tab", () => {
    renderSidebar("/admin/users");

    const shop = screen.getByRole("link", { name: /shop/i });

    expect(shop).toHaveAttribute("href", "/");
    expect(shop).toHaveAttribute("target", "_blank");
    expect(shop).toHaveAttribute("rel", "noopener noreferrer");
    expect(shop).not.toHaveAttribute("href", "/admin/shop");
  });

  it("offers the theme toggle in the admin shell", () => {
    renderSidebar("/admin/users");

    expect(
      screen.getByRole("button", { name: /switch to .* theme/i })
    ).toBeInTheDocument();
  });

  it("keeps the admin navigation links", () => {
    renderSidebar("/admin/users");

    expect(screen.getByRole("link", { name: /users/i })).toHaveAttribute(
      "href",
      "/admin/users"
    );
    expect(screen.getByRole("link", { name: /products/i })).toHaveAttribute(
      "href",
      "/admin/products"
    );
    expect(screen.getByRole("link", { name: /orders/i })).toHaveAttribute(
      "href",
      "/admin/orders"
    );
    expect(screen.getByRole("link", { name: /coupons/i })).toHaveAttribute(
      "href",
      "/admin/coupons"
    );
    expect(screen.getByRole("link", { name: /audit log/i })).toHaveAttribute(
      "href",
      "/admin/audit-logs"
    );
  });

  it("highlights the audit log route", () => {
    renderSidebar("/admin/audit-logs");

    expect(screen.getByRole("link", { name: /audit log/i })).toHaveClass(
      "bg-gray-700"
    );
    expect(screen.getByRole("link", { name: /orders/i })).toHaveClass(
      "text-gray-300"
    );
  });

  it("highlights the coupons route", () => {
    renderSidebar("/admin/coupons");

    expect(screen.getByRole("link", { name: /coupons/i })).toHaveClass(
      "bg-gray-700"
    );
    expect(screen.getByRole("link", { name: /products/i })).toHaveClass(
      "text-gray-300"
    );
  });
});
