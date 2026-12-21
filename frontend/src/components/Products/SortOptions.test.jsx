import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import SortOptions from "@/components/Products/SortOptions";

const renderSort = (entry = "/collections/all") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <SortOptions />
    </MemoryRouter>
  );

describe("SortOptions", () => {
  it("labels ascending prices as low to high", () => {
    renderSort("/collections/all?sort=priceAsc");

    expect(screen.getByRole("combobox")).toHaveTextContent(
      "Price: Low To High"
    );
  });

  it("labels descending prices as high to low", () => {
    renderSort("/collections/all?sort=priceDesc");

    expect(screen.getByRole("combobox")).toHaveTextContent(
      "Price: High To Low"
    );
  });

  it("labels popularity sorting as top rated", () => {
    renderSort("/collections/all?sort=popularity");

    expect(screen.getByRole("combobox")).toHaveTextContent("Top Rated");
  });

  it("falls back to the default label", () => {
    renderSort();

    expect(screen.getByRole("combobox")).toHaveTextContent("Default");
  });
});
