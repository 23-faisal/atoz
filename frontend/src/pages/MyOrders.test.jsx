import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useOrders", () => ({
  useMyOrders: vi.fn(),
  useCancelOrder: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import MyOrders from "@/pages/MyOrders";
import { useCancelOrder, useMyOrders } from "@/hooks/useOrders";
import { toast } from "sonner";

const makeOrder = (overrides = {}) => ({
  _id: "order-1",
  createdAt: "2026-01-15T10:00:00.000Z",
  status: "pending",
  shippingAddress: { city: "Dhaka", country: "Bangladesh" },
  items: [
    {
      productId: "p1",
      name: "Order Shirt",
      image: "https://example.com/shirt.jpg",
      price: 1000,
      size: "M",
      color: "Red",
      quantity: 2,
    },
  ],
  totalPrice: 2000,
  ...overrides,
});

const orderState = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

let mutateAsync;

beforeEach(() => {
  vi.clearAllMocks();
  useMyOrders.mockReturnValue(orderState());
  mutateAsync = vi.fn().mockResolvedValue({ success: true });
  useCancelOrder.mockReturnValue({ mutateAsync });
});

const renderWithOrder = (overrides = {}) => {
  useMyOrders.mockReturnValue(orderState({ data: [makeOrder(overrides)] }));

  render(
    <MemoryRouter>
      <MyOrders />
    </MemoryRouter>
  );
};

describe("MyOrders", () => {
  it("shows a loader while orders are loading", () => {
    useMyOrders.mockReturnValue(orderState({ isPending: true }));

    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading your orders…"
    );
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useMyOrders.mockReturnValue(
      orderState({
        isError: true,
        error: new Error("Could not load your orders"),
        refetch,
      })
    );

    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load your orders"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when there are no orders", () => {
    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    expect(
      screen.getByText("You have not placed any orders yet.")
    ).toBeInTheDocument();
  });

  it("renders the customer's real orders", () => {
    useMyOrders.mockReturnValue(
      orderState({
        data: [
          makeOrder(),
          makeOrder({
            _id: "order-2",
            createdAt: "2026-02-20T10:00:00.000Z",
            status: "delivered",
            shippingAddress: { city: "Chattogram" },
            items: [
              { name: "Order Cap", image: "", price: 500, quantity: 1 },
              { name: "Order Belt", image: "", price: 300, quantity: 1 },
            ],
            totalPrice: 800,
          }),
        ],
      })
    );

    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "#order-1" })).toHaveAttribute(
      "href",
      "/orders/order-1/confirmation"
    );
    expect(screen.getByRole("link", { name: "#order-2" })).toHaveAttribute(
      "href",
      "/orders/order-2/confirmation"
    );
    expect(screen.getByText("Dhaka")).toBeInTheDocument();
    expect(screen.getByText("Chattogram")).toBeInTheDocument();
    expect(screen.getByText("$ 2,000")).toBeInTheDocument();
    expect(screen.getByText("$ 800")).toBeInTheDocument();
    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("delivered")).toBeInTheDocument();
    expect(
      screen.getByText(
        new Date("2026-01-15T10:00:00.000Z").toLocaleDateString()
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("Product 1")).not.toBeInTheDocument();
  });

  it("cancels a pending order after confirmation", async () => {
    renderWithOrder();

    fireEvent.click(
      screen.getByRole("button", { name: "Cancel order order-1" })
    );
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm cancel" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith("order-1"));
    expect(toast.success).toHaveBeenCalledWith("Order cancelled");
    expect(
      screen.queryByRole("button", { name: "Confirm cancel" })
    ).not.toBeInTheDocument();
  });

  it("keeps the order when the customer changes their mind", () => {
    renderWithOrder();

    fireEvent.click(
      screen.getByRole("button", { name: "Cancel order order-1" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Keep order" }));

    expect(mutateAsync).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Cancel order order-1" })
    ).toBeInTheDocument();
  });

  it("reports a failed cancellation", async () => {
    mutateAsync.mockRejectedValue(
      new Error("Only pending orders can be cancelled")
    );
    renderWithOrder();

    fireEvent.click(
      screen.getByRole("button", { name: "Cancel order order-1" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancel" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Only pending orders can be cancelled"
      )
    );
    expect(
      screen.getByRole("button", { name: "Confirm cancel" })
    ).toBeInTheDocument();
  });

  it("offers cancellation only for pending unpaid orders", () => {
    useMyOrders.mockReturnValue(
      orderState({
        data: [
          makeOrder({ _id: "delivered-1", status: "delivered" }),
          makeOrder({
            _id: "paid-1",
            status: "pending",
            payment: { method: "sslcommerz", status: "paid" },
          }),
          makeOrder({ _id: "cancelled-1", status: "cancelled" }),
        ],
      })
    );

    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    expect(
      screen.queryByRole("button", { name: /cancel order/i })
    ).not.toBeInTheDocument();
  });

  it("shows refund state labels for cancelled orders", async () => {
    useMyOrders.mockReturnValue(
      orderState({
        data: [
          makeOrder({
            _id: "refund-pending",
            status: "cancelled",
            payment: { status: "pending", needsRefund: true },
          }),
          makeOrder({
            _id: "refunded",
            status: "cancelled",
            payment: { status: "refunded" },
          }),
          makeOrder({
            _id: "plain-cancelled",
            status: "cancelled",
            payment: { status: "pending" },
          }),
        ],
      })
    );

    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    expect(screen.getAllByText("Refund pending")).toHaveLength(1);
    expect(screen.getAllByText("Refunded")).toHaveLength(1);
    expect(screen.getAllByText("cancelled")).toHaveLength(3);

    await expectAccessible();
  });

  it("has no serious or critical axe violations", async () => {
    render(
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    );

    await expectAccessible();
  });
});
