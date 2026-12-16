import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import FilterSidebar from "@/components/Products/FilterSidebar";

const LocationProbe = () => {
  const location = useLocation();

  return <output data-testid="search">{location.search}</output>;
};

const renderSidebar = (entry = "/collections/all") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/collections/:collection"
          element={
            <>
              <FilterSidebar />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe("FilterSidebar", () => {
  it("adds a size to the URL while preserving the current sort", async () => {
    renderSidebar("/collections/all?sort=priceAsc");

    fireEvent.click(screen.getByLabelText("M"));

    await waitFor(() => {
      const search = new URLSearchParams(
        screen.getByTestId("search").textContent
      );

      expect(search.get("size")).toBe("M");
      expect(search.get("sort")).toBe("priceAsc");
    });
  });

  it("removes a size again when unticked", async () => {
    renderSidebar("/collections/all?size=M");

    fireEvent.click(screen.getByLabelText("M"));

    await waitFor(() =>
      expect(screen.getByTestId("search").textContent).not.toContain("size=")
    );
  });

  it("labels the price range slider", () => {
    renderSidebar();

    expect(
      screen.getByRole("slider", { name: "Price Range" })
    ).toBeInTheDocument();
  });

  it("writes the price bound and clears the page", async () => {
    renderSidebar("/collections/all?page=3");

    fireEvent.change(screen.getByRole("slider"), { target: { value: "1500" } });

    await waitFor(() => {
      const search = new URLSearchParams(
        screen.getByTestId("search").textContent
      );

      expect(search.get("maxPrice")).toBe("1500");
      expect(search.has("page")).toBe(false);
    });
  });

  it("omits the price bound at the maximum", async () => {
    renderSidebar("/collections/all?maxPrice=1500");

    fireEvent.change(screen.getByRole("slider"), { target: { value: "5000" } });

    await waitFor(() =>
      expect(
        new URLSearchParams(screen.getByTestId("search").textContent).has(
          "maxPrice"
        )
      ).toBe(false)
    );
  });

  it("toggles a color swatch from the URL", async () => {
    renderSidebar("/collections/all?color=Red");

    fireEvent.click(screen.getByRole("button", { name: "Red" }));

    await waitFor(() =>
      expect(screen.getByTestId("search").textContent).not.toContain("color=")
    );
  });

  it("ignores clicks outside the sidebar without crashing", () => {
    renderSidebar();

    expect(() =>
      fireEvent.mouseDown(document.body)
    ).not.toThrow();
  });
});
