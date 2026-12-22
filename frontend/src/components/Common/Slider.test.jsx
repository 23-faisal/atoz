import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("embla-carousel-react", () => ({
  default: () => [vi.fn(), undefined],
}));

import Slider from "@/components/Common/Slider";

const makeProduct = (overrides = {}) => ({
  _id: "new-1",
  name: "Newest Linen Shirt",
  price: 2500,
  discountPrice: 2000,
  images: [
    {
      url: "https://example.com/newest.jpg",
      altText: "Newest linen shirt",
    },
  ],
  ...overrides,
});

const renderSlider = (newArrivals) =>
  render(
    <MemoryRouter>
      <Slider newArrivals={newArrivals} />
    </MemoryRouter>
  );

describe("Slider", () => {
  it("shows newest arrivals with regular and discounted prices on one line", () => {
    renderSlider([makeProduct()]);

    const regular = screen.getByText("$ 2,500");
    const discounted = screen.getByText("$ 2,000");

    expect(regular).toHaveClass("line-through");
    expect(discounted.parentElement).toBe(regular.parentElement);
    expect(discounted.parentElement).toHaveClass("flex", "whitespace-nowrap");
    expect(screen.getByRole("link", { name: /Newest Linen Shirt/ })).toHaveAttribute(
      "href",
      "/product/new-1"
    );
    expect(screen.getByRole("group")).toHaveClass(
      "sm:basis-1/2",
      "lg:basis-1/3"
    );
  });

  it("shows only the regular price when the newest product is not discounted", () => {
    renderSlider([makeProduct({ discountPrice: undefined, price: 1800 })]);

    expect(screen.getByText("$ 1,800")).not.toHaveClass("line-through");
  });
});
