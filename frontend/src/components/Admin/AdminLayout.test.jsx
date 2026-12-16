import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import AdminLayout from "@/components/Admin/AdminLayout";

const renderLayout = () =>
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<p>Dashboard content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );

describe("AdminLayout", () => {
  it("labels the mobile menu toggle and reports its state", () => {
    renderLayout();

    const toggle = screen.getByRole("button", { name: "Open admin menu" });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "admin-sidebar");
    expect(document.getElementById("admin-sidebar")).toBeInTheDocument();

    fireEvent.click(toggle);

    expect(
      screen.getByRole("button", { name: "Close admin menu" })
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("renders the routed admin page", () => {
    renderLayout();

    expect(screen.getByText("Dashboard content")).toBeInTheDocument();
  });
});
