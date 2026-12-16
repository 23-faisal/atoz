import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import useCartStore from "@/store/cartStore";

describe("App routes", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/");
    useCartStore.setState({
      fetchCart: vi.fn().mockResolvedValue({ products: [], totalPrice: 0 }),
    });
  });

  it("renders the not-found page for unknown URLs", async () => {
    window.history.pushState({}, "", "/definitely-not-a-route");

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Page not found" })
    ).toBeInTheDocument();
  });
});
