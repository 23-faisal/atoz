import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import FilterSidebar from "@/components/Products/FilterSidebar";

const LocationProbe = () => {
  const location = useLocation();

  return (
    <>
      <span data-testid="search">{location.search}</span>
      <span data-testid="pathname">{location.pathname}</span>
    </>
  );
};

const sidebarRoutes = ({ facets, withProbe = true } = {}) => (
  <Routes>
    <Route
      path="/collections/:collection"
      element={
        <>
          <FilterSidebar facets={facets} />
          {withProbe ? <LocationProbe /> : null}
        </>
      }
    />
  </Routes>
);

const renderSidebar = (entry = "/collections/all", facets) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      {sidebarRoutes({ facets })}
    </MemoryRouter>
  );

const openDrawer = (title) => {
  fireEvent.click(screen.getByRole("button", { name: `Toggle ${title}` }));
};

const searchParams = () =>
  new URLSearchParams(screen.getByTestId("search").textContent);

describe("FilterSidebar", () => {
  it("adds a size to the URL while preserving the current sort", async () => {
    renderSidebar("/collections/all?sort=priceAsc");

    openDrawer("Sizes");
    fireEvent.click(screen.getByLabelText("M"));

    await waitFor(() => {
      const search = searchParams();

      expect(search.get("size")).toBe("M");
      expect(search.get("sort")).toBe("priceAsc");
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        "/collections/all"
      );
    });
  });

  it("removes a size again when unticked", async () => {
    renderSidebar("/collections/all?size=M");

    openDrawer("Sizes");
    fireEvent.click(screen.getByLabelText("M"));

    await waitFor(() =>
      expect(screen.getByTestId("search").textContent).not.toContain("size=")
    );
  });

  it("adds and removes a material filter in the URL", async () => {
    renderSidebar("/collections/all?sort=popularity");

    openDrawer("Material");
    fireEvent.click(screen.getByLabelText("Linen"));

    await waitFor(() => {
      const search = searchParams();

      expect(search.get("material")).toBe("Linen");
      expect(search.get("sort")).toBe("popularity");
    });

    fireEvent.click(screen.getByLabelText("Linen"));

    await waitFor(() =>
      expect(searchParams().has("material")).toBe(false)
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
      const search = searchParams();

      expect(search.get("maxPrice")).toBe("1500");
      expect(search.has("page")).toBe(false);
    });
  });

  it("omits the price bound at the maximum", async () => {
    renderSidebar("/collections/all?maxPrice=1500");

    fireEvent.change(screen.getByRole("slider"), { target: { value: "5000" } });

    await waitFor(() =>
      expect(searchParams().has("maxPrice")).toBe(false)
    );
  });

  it("toggles a color swatch from the URL", async () => {
    renderSidebar("/collections/all?color=Red");

    openDrawer("Colors");
    fireEvent.click(screen.getByRole("button", { name: "Red" }));

    await waitFor(() =>
      expect(screen.getByTestId("search").textContent).not.toContain("color=")
    );
  });

  it("ignores clicks outside the sidebar without crashing", () => {
    renderSidebar();

    expect(() => fireEvent.mouseDown(document.body)).not.toThrow();
  });

  it("renders Colors, Sizes, Brand, and Material as collapsed drawers", () => {
    renderSidebar();

    ["Colors", "Sizes", "Brand", "Material"].forEach((title) => {
      expect(
        screen.getByRole("button", { name: `Toggle ${title}` })
      ).toHaveAttribute("aria-expanded", "false");
    });
    expect(screen.queryByRole("checkbox", { name: "M" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Red" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Linen" })).toBeNull();
    expect(
      screen.queryByRole("checkbox", { name: "Urban Threads" })
    ).toBeNull();

    openDrawer("Sizes");

    expect(
      screen.getByRole("button", { name: "Toggle Sizes" })
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("checkbox", { name: "M" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "M" }).closest("div")).toHaveAttribute(
      "id",
      screen
        .getByRole("button", { name: "Toggle Sizes" })
        .getAttribute("aria-controls")
    );
    expect(
      screen.getByRole("button", { name: "Toggle Colors" })
    ).toHaveAttribute("aria-expanded", "false");

    openDrawer("Colors");

    expect(screen.getByRole("button", { name: "Red" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toggle Sizes" })
    ).toHaveAttribute("aria-expanded", "true");

    openDrawer("Sizes");

    expect(
      screen.getByRole("button", { name: "Toggle Sizes" })
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("checkbox", { name: "M" })).toBeNull();
  });

  it("keeps drawers open and option order stable when a filter changes", async () => {
    const initialFacets = {
      categories: [{ value: "Shirts", count: 3 }],
      genders: [{ value: "Men", count: 3 }],
      colors: [
        { value: "Red", count: 2 },
        { value: "Blue", count: 1 },
      ],
      sizes: [
        { value: "S", count: 2 },
        { value: "M", count: 2 },
        { value: "L", count: 2 },
      ],
      brands: [{ value: "AtoZ", count: 3 }],
      materials: [
        { value: "Cotton", count: 2 },
        { value: "Linen", count: 1 },
      ],
    };
    const { rerender } = renderSidebar("/collections/all", initialFacets);

    openDrawer("Sizes");
    openDrawer("Material");
    fireEvent.click(screen.getByRole("checkbox", { name: "M, 2 products" }));

    await waitFor(() =>
      expect(searchParams().get("size")).toBe("M")
    );

    expect(
      screen.getByRole("button", { name: "Toggle Sizes" })
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("button", { name: "Toggle Material" })
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("checkbox", { name: "M, 2 products" })).toBeChecked();

    rerender(
      <MemoryRouter initialEntries={["/collections/all?size=M"]}>
        {sidebarRoutes({
          facets: {
            ...initialFacets,
            sizes: [{ value: "S", count: 1 }],
            materials: [{ value: "Cotton", count: 1 }],
          },
        })}
      </MemoryRouter>
    );

    expect(
      screen.getByRole("button", { name: "Toggle Sizes" })
    ).toHaveAttribute("aria-expanded", "true");
    const sizeLabels = screen
      .getAllByRole("checkbox")
      .filter((checkbox) => ["S", "M", "L"].includes(checkbox.value))
      .map((checkbox) => checkbox.value);
    expect(sizeLabels).toEqual(["S", "M", "L"]);
    expect(screen.getByRole("checkbox", { name: "L, 0 products" })).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Linen, 0 products" })
    ).toBeInTheDocument();
  });

  it("renders option counts from facets beside each filter", () => {
    renderSidebar("/collections/all", {
      categories: [{ value: "Shirts", count: 2 }],
      genders: [{ value: "Men", count: 2 }],
      colors: [{ value: "Red", count: 2 }],
      sizes: [{ value: "M", count: 2 }],
      brands: [{ value: "AtoZ", count: 2 }],
      materials: [{ value: "Linen", count: 2 }],
    });

    expect(
      screen.getByRole("radio", { name: "Shirts, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Men, 2 products" })
    ).toBeInTheDocument();

    ["Colors", "Sizes", "Brand", "Material"].forEach(openDrawer);

    expect(
      screen.getByRole("checkbox", { name: "M, 2 products" })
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
    renderSidebar("/collections/all", {
      categories: [
        { value: "Shirts", count: 1 },
        { value: "Outerwear", count: 0 },
      ],
      genders: [],
      colors: [{ value: "Blue", count: 1 }],
      sizes: [{ value: "S", count: 1 }],
      brands: [{ value: "AtoZ", count: 1 }],
      materials: [{ value: "Cotton", count: 1 }],
    });

    expect(
      screen.getByRole("radio", { name: "Outerwear, 0 products" })
    ).toBeInTheDocument();

    ["Colors", "Sizes", "Brand", "Material"].forEach(openDrawer);

    expect(
      screen.getByRole("button", { name: "Blue, 1 product" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Cotton, 1 product" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("renders the full fallback options when no facets are available", () => {
    renderSidebar();

    expect(screen.getByRole("radio", { name: "Top Wear" })).toBeInTheDocument();

    ["Colors", "Sizes", "Brand", "Material"].forEach(openDrawer);

    expect(screen.getByRole("button", { name: "Red" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "XS" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Linen" })).toBeInTheDocument();
  });

  it("falls back to default options when the facet lists are empty", () => {
    renderSidebar("/collections/all", {
      categories: [],
      genders: [],
      colors: [],
      sizes: [],
      brands: [],
      materials: [],
    });

    expect(
      screen.getByRole("radio", { name: "Top Wear, 0 products" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Men, 0 products" })
    ).toBeInTheDocument();

    ["Colors", "Sizes", "Brand", "Material"].forEach(openDrawer);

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
    renderSidebar("/collections/all", {
      categories: [{ value: "Shirts", count: 2 }],
      genders: [],
      colors: [],
      sizes: [],
      brands: [],
    });

    expect(
      screen.getByRole("radio", { name: "Shirts, 2 products" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("radio", { name: "Top Wear" })
    ).not.toBeInTheDocument();
  });

  it("keeps a selected filter visible with zero count when facets omit it", () => {
    renderSidebar(
      "/collections/all?category=Coats&size=XL&brand=MissingBrand&material=Velvet",
      {
        categories: [{ value: "Shirts", count: 2 }],
        genders: [],
        colors: [],
        sizes: [{ value: "S", count: 1 }],
        brands: [{ value: "AtoZ", count: 1 }],
        materials: [{ value: "Linen", count: 1 }],
      }
    );

    const selectedCategory = screen.getByRole("radio", {
      name: "Coats, 0 products",
    });
    expect(selectedCategory).toBeChecked();

    ["Sizes", "Brand", "Material"].forEach(openDrawer);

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
