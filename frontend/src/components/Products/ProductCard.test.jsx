import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import ProductCard from "@/components/Products/ProductCard";

const makeProduct = (overrides = {}) => ({
  _id: "product-1",
  name: "Linen Shirt",
  price: 2500,
  images: [
    {
      url: "https://example.com/linen-shirt.jpg",
      altText: "White linen shirt",
    },
  ],
  ...overrides,
});

const renderCard = (product = makeProduct(), children = null) =>
  render(
    <MemoryRouter>
      <ProductCard product={product}>{children}</ProductCard>
    </MemoryRouter>
  );

describe("ProductCard", () => {
  it("renders the shared card layout with a lazy image and product link", () => {
    renderCard();

    const image = screen.getByRole("img", { name: "White linen shirt" });

    expect(image).toHaveAttribute(
      "src",
      "https://example.com/linen-shirt.jpg"
    );
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(
      screen.getByRole("link", { name: /Linen Shirt/ })
    ).toHaveAttribute("href", "/product/product-1");
    expect(screen.getByText("$ 2,500")).toBeInTheDocument();
  });

  it("shows regular and discounted prices on the same line", () => {
    renderCard(makeProduct({ discountPrice: 2100 }));

    const regular = screen.getByText("$ 2,500");
    const discounted = screen.getByText("$ 2,100");

    expect(regular).toHaveClass("line-through");
    expect(discounted.parentElement).toBe(regular.parentElement);
    expect(discounted.parentElement).toHaveClass("flex", "whitespace-nowrap");
  });

  it("does not strike through the price when there is no discount", () => {
    renderCard();

    expect(screen.getByText("$ 2,500")).not.toHaveClass("line-through");
  });

  it("renders optional card actions below the product link", () => {
    renderCard(makeProduct(), <button type="button">Remove</button>);

    expect(
      screen.getByRole("button", { name: "Remove" })
    ).toBeInTheDocument();
  });

  it("uses a stronger light-mode shadow and reveals an action on hover/focus", () => {
    const { container } = renderCard();
    const card = container.querySelector("article");

    expect(card).toHaveClass(
      "group",
      "shadow-xl",
      "shadow-slate-900/15",
      "dark:shadow-sm",
      "hover:shadow-2xl",
      "focus-within:shadow-2xl"
    );

    const cta = screen.getByText("View product");
    expect(cta.parentElement).toHaveClass(
      "group-hover:opacity-100",
      "group-focus-within:opacity-100"
    );
    expect(cta).toHaveClass("bg-hello-red", "text-white");
  });
});
