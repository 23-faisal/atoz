import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
});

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

  it("offers a skip link that targets the focusable main landmark", () => {
    renderLayout();

    const link = screen.getByRole("link", { name: "Skip to main content" });
    const main = screen.getByRole("main");

    expect(link).toHaveAttribute("href", "#main-content");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
  });

  it("keeps the admin shell when a routed page crashes", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Boom = () => {
      throw new Error("boom");
    };

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Boom />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(
      screen.getByRole("button", { name: "Open admin menu" })
    ).toBeInTheDocument();
    expect(document.getElementById("admin-sidebar")).toBeInTheDocument();
  });
});
