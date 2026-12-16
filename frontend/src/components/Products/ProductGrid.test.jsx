import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import ProductGrid from "@/components/Products/ProductGrid";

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

describe("ProductGrid", () => {
  it("loads catalogue images lazily without blocking decoding", () => {
    render(
      <MemoryRouter>
        <ProductGrid products={[makeProduct()]} />
      </MemoryRouter>
    );

    const image = screen.getByRole("img", { name: "White linen shirt" });

    expect(image).toHaveAttribute(
      "src",
      "https://example.com/linen-shirt.jpg"
    );
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
  });

  it("falls back to the product name when alt text is missing", () => {
    render(
      <MemoryRouter>
        <ProductGrid
          products={[
            makeProduct({
              name: "Everyday Tee",
              images: [{ url: "https://example.com/tee.jpg" }],
            }),
          ]}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("img", { name: "Everyday Tee" })
    ).toBeInTheDocument();
  });
});
