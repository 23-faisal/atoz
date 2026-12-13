import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Navbar from "@/components/Common/Navbar";

const renderNavbar = () =>
  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>
  );

const hrefs = (matcher) =>
  screen
    .getAllByRole("link", { name: matcher })
    .map((link) => link.getAttribute("href"));

describe("Navbar links", () => {
  it("points Men at the male collection", () => {
    renderNavbar();

    expect(hrefs(/^men$/i).length).toBeGreaterThan(0);
    hrefs(/^men$/i).forEach((href) =>
      expect(href).toContain("/collections/all?gender=Men")
    );
  });

  it("points Women at the female collection", () => {
    renderNavbar();

    hrefs(/^women$/i).forEach((href) =>
      expect(href).toContain("/collections/all?gender=Women")
    );
  });

  it("points top wear and bottom wear at their categories", () => {
    renderNavbar();

    hrefs(/^top wear$/i).forEach((href) =>
      expect(href).toContain("/collections/all?category=Top%20Wear")
    );
    hrefs(/^bottom wear$/i).forEach((href) =>
      expect(href).toContain("/collections/all?category=Bottom%20Wear")
    );
  });

  it("links to the profile page", () => {
    renderNavbar();

    hrefs(/profile/i).forEach((href) => expect(href).toBe("/profile"));
  });

  it("keeps the admin entry point", () => {
    renderNavbar();

    expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute(
      "href",
      "/admin"
    );
  });
});
