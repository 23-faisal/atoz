import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import SearchBar from "@/components/Common/SearchBar";

const LocationProbe = () => {
  const location = useLocation();

  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
};

const renderSearchBar = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <SearchBar />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  );

const openSearch = () => {
  fireEvent.click(screen.getByRole("button", { name: "Open search" }));
};

describe("SearchBar", () => {
  it("gives the search field an accessible name", () => {
    renderSearchBar();
    openSearch();

    expect(screen.getByLabelText("Search products")).toHaveAttribute(
      "type",
      "text"
    );
  });

  it("opens the search input", () => {
    renderSearchBar();

    openSearch();

    expect(screen.getByPlaceholderText("Search...")).toBeInTheDocument();
  });

  it("uses an accessible placeholder utility", () => {
    renderSearchBar();
    openSearch();

    const input = screen.getByPlaceholderText("Search...");

    expect(input.className).toContain("placeholder:text-slate-700");
    expect(input.className).not.toContain("placeholder-text-");
  });

  it("navigates to the catalog with a trimmed search term", () => {
    renderSearchBar();
    openSearch();

    fireEvent.change(screen.getByPlaceholderText("Search..."), {
      target: { value: "  linen shirt  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    const location = screen.getByTestId("location").textContent;
    const params = new URLSearchParams(location.split("?")[1]);

    expect(location).toContain("/collections/all");
    expect(params.get("search")).toBe("linen shirt");
  });

  it("opens the catalog without a search param for an empty query", () => {
    renderSearchBar();
    openSearch();

    fireEvent.change(screen.getByPlaceholderText("Search..."), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/collections/all"
    );
    expect(screen.getByTestId("location").textContent).not.toContain("search=");
  });

  it("closes the search input without submitting", () => {
    renderSearchBar();
    openSearch();

    fireEvent.change(screen.getByPlaceholderText("Search..."), {
      target: { value: "coat" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close search" }));

    expect(screen.queryByPlaceholderText("Search...")).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/$/);
  });
});
