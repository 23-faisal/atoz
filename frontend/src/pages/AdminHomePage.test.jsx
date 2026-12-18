import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAdminMetrics", () => ({
  useAdminMetrics: vi.fn(),
}));

import AdminHomePage from "@/pages/AdminHomePage";
import { useAdminMetrics } from "@/hooks/useAdminMetrics";

const metricsState = (overrides = {}) => ({
  data: {
    revenue: 0,
    orderCount: 0,
    productCount: 0,
    userCount: 0,
    recentOrders: [],
  },
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

const makeOrder = (overrides = {}) => ({
  _id: "order-1",
  user: { name: "Dashboard Buyer", email: "buyer@example.com" },
  totalPrice: 2500,
  status: "pending",
  ...overrides,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminHomePage />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  useAdminMetrics.mockReturnValue(metricsState());
});

describe("AdminHomePage", () => {
  it("shows a loader while metrics are loading", () => {
    useAdminMetrics.mockReturnValue(metricsState({ isPending: true }));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading dashboard…"
    );
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminMetrics.mockReturnValue(
      metricsState({
        isError: true,
        error: new Error("Could not load the dashboard"),
        refetch,
      })
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load the dashboard"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("renders totals and links to the management pages", () => {
    useAdminMetrics.mockReturnValue(
      metricsState({
        data: {
          revenue: 2250,
          orderCount: 6,
          productCount: 4,
          userCount: 3,
          recentOrders: [],
        },
      })
    );

    renderPage();

    expect(screen.getByText("$ 2,250")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage Orders" })).toHaveAttribute(
      "href",
      "/admin/orders"
    );
    expect(
      screen.getByRole("link", { name: "Manage Orders" }).className
    ).toContain("text-blue-700");
    expect(
      screen.getByRole("link", { name: "Manage Products" })
    ).toHaveAttribute("href", "/admin/products");
    expect(screen.getByRole("link", { name: "Manage Users" })).toHaveAttribute(
      "href",
      "/admin/users"
    );
  });

  it("shows an empty state when there are no recent orders", () => {
    renderPage();

    expect(screen.getByText("No recent orders yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("lists recent orders with customer, total, and status", () => {
    useAdminMetrics.mockReturnValue(
      metricsState({
        data: {
          revenue: 3300,
          orderCount: 2,
          productCount: 1,
          userCount: 2,
          recentOrders: [
            makeOrder(),
            makeOrder({
              _id: "order-2",
              user: { name: "Second Buyer", email: "second@example.com" },
              totalPrice: 800,
              status: "delivered",
            }),
          ],
        },
      })
    );

    renderPage();

    expect(screen.getByText("#order-1")).toBeInTheDocument();
    expect(screen.getByText("#order-2")).toBeInTheDocument();
    expect(screen.getByText("Dashboard Buyer")).toBeInTheDocument();
    expect(screen.getByText("buyer@example.com")).toBeInTheDocument();
    expect(screen.getByText("buyer@example.com").className).toContain(
      "text-slate-600"
    );
    expect(screen.getByText("Second Buyer")).toBeInTheDocument();
    expect(screen.getByText("$ 2,500")).toBeInTheDocument();
    expect(screen.getByText("$ 800")).toBeInTheDocument();
    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("delivered")).toBeInTheDocument();

    const table = screen.getByRole("table", { name: "Recent orders" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Order ID",
      "Customer",
      "Total Price",
      "Status",
    ]);
    headers.forEach((header) => {
      expect(header).toHaveAttribute("scope", "col");
    });
  });
  it("has no serious or critical axe violations", async () => {
    renderPage();

    await expectAccessible();
  });
});
