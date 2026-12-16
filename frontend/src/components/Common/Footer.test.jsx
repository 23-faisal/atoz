import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import Footer from "@/components/Common/Footer";

const renderFooter = () =>
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>
  );

describe("Footer", () => {
  it("labels the newsletter email field", () => {
    renderFooter();

    const email = screen.getByLabelText("Email address");

    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("placeholder", "Enter your email");
  });

  it("keeps the subscribe action reachable by name", () => {
    renderFooter();

    expect(
      screen.getByRole("button", { name: "Subscribe" })
    ).toBeInTheDocument();
  });
});
