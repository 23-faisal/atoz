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

  it("adds and removes a material filter in the URL", async () => {
    renderSidebar("/collections/all?sort=popularity");

    fireEvent.click(screen.getByLabelText("Linen"));

    await waitFor(() => {
      const search = new URLSearchParams(
        screen.getByTestId("search").textContent
      );

      expect(search.get("material")).toBe("Linen");
      expect(search.get("sort")).toBe("popularity");
    });

    fireEvent.click(screen.getByLabelText("Linen"));

    await waitFor(() =>
      expect(
        new URLSearchParams(screen.getByTestId("search").textContent).has(
          "material"
        )
      ).toBe(false)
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

  it("renders option counts from facets beside each filter", () => {
    render(
      <MemoryRouter initialEntries={["/collections/all"]}>
        <Routes>
          <Route
            path="/collections/:collection"
            element={
              <FilterSidebar
                facets={{
                  categories: [{ value: "Shirts", count: 2 }],
                  genders: [{ value: "Men", count: 2 }],
                  colors: [{ value: "Red", count: 2 }],
                  sizes: [{ value: "M", count: 2 }],
                  brands: [{ value: "AtoZ", count: 2 }],
                  materials: [{ value: "Linen", count: 2 }],
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("checkbox", { name: "M, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Shirts, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Men, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Red, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "AtoZ, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Linen, 2 products" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("2").length).toBeGreaterThan(0);
  });

  it("shows a zero count for options without matches and singular labels", () => {
    render(
      <MemoryRouter initialEntries={["/collections/all"]}>
        <Routes>
          <Route
            path="/collections/:collection"
            element={
              <FilterSidebar
                facets={{
                  categories: [
                    { value: "Shirts", count: 1 },
                    { value: "Outerwear", count: 0 },
                  ],
                  genders: [],
                  colors: [{ value: "Blue", count: 1 }],
                  sizes: [{ value: "S", count: 1 }],
                  brands: [{ value: "AtoZ", count: 1 }],
                  materials: [{ value: "Cotton", count: 1 }],
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("button", { name: "Blue, 1 product" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Outerwear, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Cotton, 1 product" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("renders the full fallback options when no facets are available", () => {
    renderSidebar();

    expect(screen.getByRole("radio", { name: "Top Wear" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Red" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "XS" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Linen" })).toBeInTheDocument();
  });

  it("falls back to default options when the facet lists are empty", () => {
    render(
      <MemoryRouter initialEntries={["/collections/all"]}>
        <Routes>
          <Route
            path="/collections/:collection"
            element={
              <FilterSidebar
                facets={{
                  categories: [],
                  genders: [],
                  colors: [],
                  sizes: [],
                  brands: [],
                  materials: [],
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("radio", { name: "Top Wear, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Men, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Red, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "XS, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Urban Threads, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Linen, 0 products" })
    ).toBeInTheDocument();
  });

  it("keeps the loaded option list instead of placeholders", () => {
    render(
      <MemoryRouter initialEntries={["/collections/all"]}>
        <Routes>
          <Route
            path="/collections/:collection"
            element={
              <FilterSidebar
                facets={{
                  categories: [{ value: "Shirts", count: 2 }],
                  genders: [],
                  colors: [],
                  sizes: [],
                  brands: [],
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("radio", { name: "Shirts, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("radio", { name: "Top Wear" })
    ).not.toBeInTheDocument();
  });

  it("keeps a selected filter visible with zero count when facets omit it", () => {
    render(
      <MemoryRouter
        initialEntries={[
          "/collections/all?category=Coats&size=XL&brand=MissingBrand&material=Velvet",
        ]}
      >
        <Routes>
          <Route
            path="/collections/:collection"
            element={
              <FilterSidebar
                facets={{
                  categories: [{ value: "Shirts", count: 2 }],
                  genders: [],
                  colors: [],
                  sizes: [{ value: "S", count: 1 }],
                  brands: [{ value: "AtoZ", count: 1 }],
                  materials: [{ value: "Linen", count: 1 }],
                }}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    const selectedCategory = screen.getByRole("radio", {
      name: "Coats, 0 products",
    });
    expect(selectedCategory).toBeChecked();
    const selectedSize = screen.getByRole("checkbox", {
      name: "XL, 0 products",
    });
    expect(selectedSize).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "MissingBrand, 0 products" })
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Velvet, 0 products" })
    ).toBeChecked();
  });
});
