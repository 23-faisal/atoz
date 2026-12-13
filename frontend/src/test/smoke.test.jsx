import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button", () => {
  it("renders its label", () => {
    render(<Button>Add to cart</Button>);

    expect(
      screen.getByRole("button", { name: "Add to cart" })
    ).toBeInTheDocument();
  });

  it("calls onClick when clicked", () => {
    const onClick = vi.fn();

    render(<Button onClick={onClick}>Checkout</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
