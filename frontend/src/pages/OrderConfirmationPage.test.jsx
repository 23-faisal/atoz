import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useOrders", () => ({
  useOrder: vi.fn(),
}));

import OrderConfirmationPage from "@/pages/OrderConfirmationPage";
import { useOrder } from "@/hooks/useOrders";

const makeOrder = (overrides = {}) => ({
  _id: "order-1",
  createdAt: "2026-01-15T10:00:00.000Z",
  status: "processing",
  itemsPrice: 1800,
  shippingPrice: 120,
  taxPrice: 80,
  totalPrice: 2000,
  payment: { method: "sslcommerz", status: "paid" },
  items: [
    {
      productId: "p1",
      name: "Order Shirt",
      image: "https://example.com/shirt.jpg",
      price: 900,
      size: "M",
      color: "Red",
      quantity: 2,
    },
  ],
  shippingAddress: {
    fullName: "Test Buyer",
    phone: "01700000000",
    address: "1 Main Street",
    city: "Dhaka",
    postalCode: "1200",
    country: "Bangladesh",
  },
  ...overrides,
});

const orderState = (overrides = {}) => ({
  data: makeOrder(),
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

const renderPage = (orderId = "order-1") =>
  render(
    <MemoryRouter initialEntries={[`/orders/${orderId}/confirmation`]}>
      <Routes>
        <Route
          path="/orders/:orderId/confirmation"
          element={<OrderConfirmationPage />}
        />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  useOrder.mockReturnValue(orderState());
});

describe("OrderConfirmationPage", () => {
  it("shows a loader while the order is loading", () => {
    useOrder.mockReturnValue(orderState({ data: undefined, isPending: true }));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading your order…");
    expect(useOrder).toHaveBeenCalledWith("order-1");
  });

  it("renders the order id, items, totals, payment, and shipping address", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Order confirmation" })
    ).toBeInTheDocument();
    expect(screen.getByText(/Order ID: order-1/)).toBeInTheDocument();
    expect(
      screen.getByText(
        new Date("2026-01-15T10:00:00.000Z").toLocaleString()
      )
    ).toBeInTheDocument();
    expect(screen.getByText("processing")).toBeInTheDocument();
    expect(screen.getByText("Online (SSLCommerz)")).toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();

    expect(screen.getByText("Order Shirt")).toBeInTheDocument();
    expect(screen.getByAltText("Order Shirt")).toHaveAttribute(
      "src",
      "https://example.com/shirt.jpg"
    );
    expect(screen.getByText(/M · Red · Qty: 2/)).toBeInTheDocument();
    expect(screen.getByText("$ 900")).toBeInTheDocument();
    // The line total and the items subtotal are the same amount here.
    expect(screen.getAllByText("$ 1,800")).toHaveLength(2);
    expect(screen.getByText("$ 120")).toBeInTheDocument();
    expect(screen.getByText("$ 80")).toBeInTheDocument();
    expect(screen.getByText("$ 2,000")).toBeInTheDocument();

    expect(screen.getByText("Test Buyer")).toBeInTheDocument();
    expect(screen.getByText("1 Main Street")).toBeInTheDocument();
    expect(screen.getByText("Dhaka, 1200, Bangladesh")).toBeInTheDocument();
    expect(screen.getByText("01700000000")).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "View my orders" })
    ).toHaveAttribute("href", "/profile");
    expect(
      screen.getByRole("link", { name: "Continue shopping" })
    ).toHaveAttribute("href", "/");
  });

  it("shows a not-found state for a missing or foreign order", () => {
    useOrder.mockReturnValue(
      orderState({
        data: undefined,
        isError: true,
        error: Object.assign(new Error("Order not found"), { status: 404 }),
      })
    );

    renderPage("missing-order");

    expect(
      screen.getByText("We could not find that order.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View my orders" })
    ).toHaveAttribute("href", "/profile");
  });

  it("shows a not-found state when the payload has no order", () => {
    useOrder.mockReturnValue(orderState({ data: null }));

    renderPage();

    expect(
      screen.getByText("We could not find that order.")
    ).toBeInTheDocument();
  });

  it("shows a retryable error for server failures", () => {
    const refetch = vi.fn();
    useOrder.mockReturnValue(
      orderState({
        data: undefined,
        isError: true,
        error: Object.assign(new Error("Could not load your order"), {
          status: 500,
        }),
        refetch,
      })
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load your order"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows the coupon discount when one was applied", async () => {
    useOrder.mockReturnValue(
      orderState({
        data: makeOrder({
          itemsPrice: 2000,
          discountAmount: 250,
          couponCode: "SAVE250",
          shippingPrice: 100,
          taxPrice: 50,
          totalPrice: 1900,
        }),
      })
    );

    renderPage();

    expect(screen.getByText("Discount (SAVE250)")).toBeInTheDocument();
    expect(screen.getByText("- $ 250")).toBeInTheDocument();
    expect(screen.getByText("$ 2,000")).toBeInTheDocument();
    expect(screen.getByText("$ 1,900")).toBeInTheDocument();

    await expectAccessible();
  });

  it("hides the discount row when no discount was applied", () => {
    useOrder.mockReturnValue(
      orderState({
        data: makeOrder({ discountAmount: 0, couponCode: "" }),
      })
    );

    renderPage();

    expect(screen.queryByText(/Discount/)).not.toBeInTheDocument();
  });

  it("handles an order without items or optional address fields", () => {
    useOrder.mockReturnValue(
      orderState({
        data: makeOrder({
          status: "cancelled",
          items: [],
          itemsPrice: 0,
          shippingPrice: 0,
          taxPrice: 0,
          totalPrice: 0,
          payment: undefined,
          shippingAddress: { fullName: "Test Buyer" },
        }),
      })
    );

    renderPage();

    expect(screen.getByText("This order has no items.")).toBeInTheDocument();
    expect(screen.getByText("Cash on delivery")).toBeInTheDocument();
    expect(screen.getByText("cancelled")).toBeInTheDocument();
  });
  it("shows a refund-pending label for a cancelled order awaiting refund", async () => {
    useOrder.mockReturnValue(
      orderState({
        data: makeOrder({
          status: "cancelled",
          payment: {
            method: "sslcommerz",
            status: "pending",
            needsRefund: true,
          },
        }),
      })
    );

    renderPage();

    expect(screen.getByText("Refund pending")).toBeInTheDocument();

    await expectAccessible();
  });

  it("shows a refunded label for a refunded cancelled order", () => {
    useOrder.mockReturnValue(
      orderState({
        data: makeOrder({
          status: "cancelled",
          payment: { method: "sslcommerz", status: "refunded" },
        }),
      })
    );

    renderPage();

    expect(screen.getByText("Refunded")).toBeInTheDocument();
  });

  it("shows no refund label for an ordinary cancelled order", () => {
    useOrder.mockReturnValue(
      orderState({
        data: makeOrder({
          status: "cancelled",
          payment: { method: "cod", status: "pending" },
        }),
      })
    );

    renderPage();

    expect(screen.queryByText("Refund pending")).not.toBeInTheDocument();
    expect(screen.queryByText("Refunded")).not.toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    renderPage();

    await expectAccessible();
  });
});
