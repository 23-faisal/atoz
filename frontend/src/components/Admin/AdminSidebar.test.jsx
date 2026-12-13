import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import AdminSidebar from "@/components/Admin/AdminSidebar";

const renderSidebar = (entry = "/admin/users") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AdminSidebar />
    </MemoryRouter>
  );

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
});
