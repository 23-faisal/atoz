import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Hero from "@/components/Layout/Hero";
import Footer from "@/components/Common/Footer";

describe("Hero", () => {
  it("sends shoppers to the catalog", () => {
    const { container } = render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Shop Now" })).toHaveAttribute(
      "href",
      "/collections/all"
    );
    expect(container.querySelector(".bg-black\\/60")).toBeInTheDocument();
  });
});

describe("Footer shop links", () => {
  const renderFooter = () =>
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

  it("links every shop entry to a filtered collection", () => {
    renderFooter();

    expect(
      screen.getByRole("link", { name: "Men's Top wear" }).getAttribute("href")
    ).toBe("/collections/all?gender=Men&category=Top%20Wear");
    expect(
      screen
        .getByRole("link", { name: "Men's Bottom wear" })
        .getAttribute("href")
    ).toBe("/collections/all?gender=Men&category=Bottom%20Wear");
    expect(
      screen
        .getByRole("link", { name: "Women's Top wear" })
        .getAttribute("href")
    ).toBe("/collections/all?gender=Women&category=Top%20Wear");
    expect(
      screen
        .getByRole("link", { name: "Women's Bottom wear" })
        .getAttribute("href")
    ).toBe("/collections/all?gender=Women&category=Bottom%20Wear");
  });
});
