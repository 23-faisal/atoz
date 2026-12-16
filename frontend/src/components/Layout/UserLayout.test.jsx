import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/Common/Header", () => ({
  default: () => <header>Header</header>,
}));
vi.mock("@/components/Common/Footer", () => ({
  default: () => <footer>Footer</footer>,
}));

import UserLayout from "@/components/Layout/UserLayout";

const renderLayout = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<UserLayout />}>
          <Route index element={<p>Page content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );

describe("UserLayout", () => {
  it("offers a skip link that targets the focusable main landmark", () => {
    renderLayout();

    const link = screen.getByRole("link", { name: "Skip to main content" });
    const main = screen.getByRole("main");

    expect(link).toHaveAttribute("href", "#main-content");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(screen.getByText("Page content")).toBeInTheDocument();
  });
});
