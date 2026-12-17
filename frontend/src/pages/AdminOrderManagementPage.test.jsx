import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useOrders", () => ({
  useAllOrders: vi.fn(),
  useRefundOrder: vi.fn(),
  useUpdateOrderStatus: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminOrderManagementPage from "@/pages/AdminOrderManagementPage";
import {
  useAllOrders,
  useRefundOrder,
  useUpdateOrderStatus,
} from "@/hooks/useOrders";
import { toast } from "sonner";

const makeOrder = (overrides = {}) => ({
  _id: "order-1",
  user: { name: "Order Buyer", email: "buyer@example.com" },
  totalPrice: 2500,
  status: "pending",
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
let refundAsync;

beforeEach(() => {
  vi.clearAllMocks();
  mutateAsync = vi.fn().mockResolvedValue({ success: true });
  refundAsync = vi.fn().mockResolvedValue({ success: true });
  useAllOrders.mockReturnValue(orderState());
  useUpdateOrderStatus.mockReturnValue({ mutateAsync });
  useRefundOrder.mockReturnValue({ mutateAsync: refundAsync });
});

describe("AdminOrderManagementPage", () => {
  it("shows a loader while orders are loading", () => {
    useAllOrders.mockReturnValue(orderState({ isPending: true }));

    render(<AdminOrderManagementPage />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading orders…");
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAllOrders.mockReturnValue(
      orderState({
        isError: true,
        error: new Error("Could not load orders"),
        refetch,
      })
    );

    render(<AdminOrderManagementPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load orders"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when there are no orders", () => {
    render(<AdminOrderManagementPage />);

    expect(screen.getByText("No orders found.")).toBeInTheDocument();
  });

  it("lists orders with the customer, total, and only the allowed actions", () => {
    useAllOrders.mockReturnValue(
      orderState({
        data: [
          makeOrder(),
          makeOrder({
            _id: "order-2",
            status: "delivered",
            totalPrice: 800,
          }),
        ],
      })
    );

    render(<AdminOrderManagementPage />);

    expect(screen.getByText("#order-1")).toBeInTheDocument();
    expect(screen.getByText("#order-2")).toBeInTheDocument();
    expect(screen.getAllByText("Order Buyer")).toHaveLength(2);
    expect(screen.getAllByText("buyer@example.com")).toHaveLength(2);
    expect(screen.getByText("$ 2,500")).toBeInTheDocument();
    expect(screen.getByText("$ 800")).toBeInTheDocument();
    expect(screen.getByText("No actions")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start processing" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cancel order" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark delivered" })
    ).not.toBeInTheDocument();

    const table = screen.getByRole("table", {
      name: "Orders with customer, status, and available actions",
    });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Order ID",
      "Customer",
      "Total Price",
      "Status",
      "Actions",
    ]);
    headers.forEach((header) => {
      expect(header).toHaveAttribute("scope", "col");
    });
  });

  it("persists a status change and confirms it", async () => {
    useAllOrders.mockReturnValue(orderState({ data: [makeOrder()] }));

    render(<AdminOrderManagementPage />);
    fireEvent.click(screen.getByRole("button", { name: "Start processing" }));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        orderId: "order-1",
        status: "processing",
      })
    );
    expect(toast.success).toHaveBeenCalledWith(
      "Order #order-1 is now processing"
    );
  });

  it("shows an API error and re-enables the actions", async () => {
    mutateAsync.mockRejectedValue(
      new Error("Cannot change order status from delivered to processing")
    );
    useAllOrders.mockReturnValue(orderState({ data: [makeOrder()] }));

    render(<AdminOrderManagementPage />);
    fireEvent.click(screen.getByRole("button", { name: "Start processing" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Cannot change order status from delivered to processing"
      )
    );
    expect(
      screen.getByRole("button", { name: "Start processing" })
    ).toBeEnabled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("flags a refund and records it when the admin is done", async () => {
    useAllOrders.mockReturnValue(
      orderState({
        data: [
          makeOrder({
            status: "cancelled",
            payment: { status: "pending", needsRefund: true },
          }),
        ],
      })
    );

    render(<AdminOrderManagementPage />);

    expect(screen.getByText("Refund needed")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark refunded" }));

    await waitFor(() => expect(refundAsync).toHaveBeenCalledWith("order-1"));
    expect(toast.success).toHaveBeenCalledWith(
      "Order #order-1 marked as refunded"
    );
  });

  it("reports a failed refund and leaves the button usable", async () => {
    refundAsync.mockRejectedValue(new Error("This order does not need a refund"));
    useAllOrders.mockReturnValue(
      orderState({
        data: [
          makeOrder({
            status: "cancelled",
            payment: { status: "pending", needsRefund: true },
          }),
        ],
      })
    );

    render(<AdminOrderManagementPage />);
    fireEvent.click(screen.getByRole("button", { name: "Mark refunded" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "This order does not need a refund"
      )
    );
    expect(
      screen.getByRole("button", { name: "Mark refunded" })
    ).toBeEnabled();
  });

  it("has no serious or critical axe violations", async () => {
    render(<AdminOrderManagementPage />);

    await expectAccessible();
  });
});
