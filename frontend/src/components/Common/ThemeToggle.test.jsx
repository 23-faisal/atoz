import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ThemeToggle from "@/components/Common/ThemeToggle";

const renderToggle = (props = {}) =>
  render(
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      enableColorScheme
      storageKey="theme"
    >
      <ThemeToggle {...props} />
    </ThemeProvider>
  );

const resetTheme = () => {
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
};

beforeEach(resetTheme);

afterEach(() => {
  vi.restoreAllMocks();
  resetTheme();
});

describe("ThemeToggle", () => {
  it("cycles system, light, and dark preferences", async () => {
    renderToggle();

    const button = screen.getByRole("button", {
      name: "Switch to light theme",
    });

    fireEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAccessibleName("Switch to dark theme")
    );
    expect(localStorage.getItem("theme")).toBe("light");

    fireEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAccessibleName("Switch to system theme")
    );
    expect(localStorage.getItem("theme")).toBe("dark");

    fireEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAccessibleName("Switch to light theme")
    );
    expect(localStorage.getItem("theme")).toBe("system");
  });

  it("applies a stored dark preference to the document", async () => {
    localStorage.setItem("theme", "dark");

    renderToggle();

    await waitFor(() =>
      expect(document.documentElement).toHaveClass("dark")
    );
    expect(
      screen.getByRole("button", { name: "Switch to system theme" })
    ).toBeInTheDocument();
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("honours the system dark preference by default", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    renderToggle();

    await waitFor(() =>
      expect(document.documentElement).toHaveClass("dark")
    );
    expect(
      screen.getByRole("button", { name: "Switch to light theme" })
    ).toBeInTheDocument();
  });

  it("renders safely without a provider", () => {
    render(<ThemeToggle />);

    expect(
      screen.getByRole("button", { name: "Switch to light theme" })
    ).toBeInTheDocument();
  });

  it("keeps the prepaint script in the HTML entry point", () => {
    const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
    const script = readFileSync(
      join(process.cwd(), "public", "theme.js"),
      "utf8"
    );

    expect(html).toContain('src="/theme.js"');
    expect(script).toContain('localStorage.getItem("theme")');
    expect(script).toContain("prefers-color-scheme: dark");
    expect(script).toContain('classList.toggle("dark"');
  });
});
