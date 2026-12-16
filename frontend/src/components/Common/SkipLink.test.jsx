import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import SkipLink from "@/components/Common/SkipLink";

describe("SkipLink", () => {
  it("targets the main landmark and stays hidden until focused", () => {
    render(
      <div>
        <SkipLink />
        <main id="main-content">Page body</main>
      </div>
    );

    const link = screen.getByRole("link", { name: "Skip to main content" });

    expect(link).toHaveAttribute("href", "#main-content");
    expect(link).toHaveClass("sr-only");
    expect(link).toHaveClass("focus:not-sr-only");
  });
});
