import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAdminCoupons", () => ({
  useAdminCoupons: vi.fn(),
  useDeleteCoupon: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminCouponManagementPage from "@/pages/AdminCouponManagementPage";
import {
  useAdminCoupons,
  useDeleteCoupon,
} from "@/hooks/useAdminCoupons";
import { toast } from "sonner";

const makeCoupon = (overrides = {}) => ({
  _id: "coupon-1",
  code: "SAVE10",
  discountType: "percentage",
  value: 10,
  minOrderValue: 1000,
  maxDiscount: 500,
  expiresAt: "2030-01-15T00:00:00.000Z",
  isActive: true,
  ...overrides,
});

const couponsState = (overrides = {}) => ({
  data: {
    coupons: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  },
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminCouponManagementPage />
    </MemoryRouter>
  );

let removeCoupon;

beforeEach(() => {
  vi.clearAllMocks();
  removeCoupon = vi.fn().mockResolvedValue({ success: true });
  useAdminCoupons.mockReturnValue(couponsState());
  useDeleteCoupon.mockReturnValue({ mutateAsync: removeCoupon });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AdminCouponManagementPage", () => {
  it("shows a loader while coupons are loading", () => {
    useAdminCoupons.mockReturnValue(couponsState({ isPending: true }));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading coupons…");
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminCoupons.mockReturnValue(
      couponsState({
        isError: true,
        error: new Error("Could not load coupons"),
        refetch,
      })
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load coupons"
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when there are no coupons", () => {
    renderPage();

    expect(screen.getByText("No coupons found.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("lists coupons with discount rules, expiry, and status", async () => {
    useAdminCoupons.mockReturnValue(
      couponsState({
        data: {
          coupons: [
            makeCoupon(),
            makeCoupon({
              _id: "coupon-2",
              code: "FLAT250",
              discountType: "fixed",
              value: 250,
              minOrderValue: 0,
              maxDiscount: 0,
              expiresAt: null,
              isActive: false,
            }),
            makeCoupon({
              _id: "coupon-3",
              code: "BAD25",
              value: 25,
              expiresAt: "not-a-date",
            }),
          ],
          total: 3,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    expect(screen.getByRole("heading", { name: "Coupons" })).toBeInTheDocument();
    expect(screen.getByText("3 coupons")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Add Coupon" })
    ).toHaveAttribute("href", "/admin/coupons/new");
    const table = within(screen.getByRole("table"));
    expect(table.getByText("SAVE10")).toBeInTheDocument();
    expect(table.getByText("10% off")).toBeInTheDocument();
    expect(table.getByText("FLAT250")).toBeInTheDocument();
    expect(table.getByText("$ 250 off")).toBeInTheDocument();
    expect(table.getAllByText("$ 1,000")).toHaveLength(2);
    expect(table.getAllByText("$ 500")).toHaveLength(2);
    expect(table.getAllByText("None")).toHaveLength(2);
    expect(
      table.getByText(new Date("2030-01-15T00:00:00.000Z").toLocaleDateString())
    ).toBeInTheDocument();
    expect(table.getByText("Never")).toBeInTheDocument();
    expect(table.getByText("Unknown")).toBeInTheDocument();
    expect(table.getAllByText("Active")).toHaveLength(2);
    expect(table.getByText("Inactive")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Edit" })).toHaveLength(3);
    expect(screen.getAllByRole("link", { name: "Edit" })[0]).toHaveAttribute(
      "href",
      "/admin/coupons/coupon-1/edit"
    );

    await expectAccessible();
  });

  it("searches coupon codes and resets to the first page", async () => {
    useAdminCoupons.mockImplementation((args = {}) =>
      couponsState({
        data: {
          coupons: [makeCoupon()],
          total: 25,
          page: args.page ?? 1,
          pageSize: 10,
          totalPages: 3,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(useAdminCoupons).toHaveBeenCalledWith({
        page: 2,
        search: "",
        isActive: "",
      })
    );

    fireEvent.change(screen.getByLabelText("Search"), {
      target: { value: "  save  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(useAdminCoupons).toHaveBeenLastCalledWith({
        page: 1,
        search: "save",
        isActive: "",
      })
    );
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("filters by active state and resets to the first page", async () => {
    useAdminCoupons.mockImplementation((args = {}) =>
      couponsState({
        data: {
          coupons: [makeCoupon()],
          total: 25,
          page: args.page ?? 1,
          pageSize: 10,
          totalPages: 3,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(useAdminCoupons).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      )
    );

    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "false" },
    });

    await waitFor(() =>
      expect(useAdminCoupons).toHaveBeenLastCalledWith({
        page: 1,
        search: "",
        isActive: "false",
      })
    );
  });

  it("deletes a confirmed coupon", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    useAdminCoupons.mockReturnValue(
      couponsState({
        data: {
          coupons: [makeCoupon()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Delete SAVE10" }));

    await waitFor(() => expect(removeCoupon).toHaveBeenCalledWith("coupon-1"));
    expect(toast.success).toHaveBeenCalledWith("Coupon deleted successfully");
  });

  it("does not delete when the confirmation is dismissed", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    useAdminCoupons.mockReturnValue(
      couponsState({
        data: {
          coupons: [makeCoupon()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Delete SAVE10" }));

    expect(confirm).toHaveBeenCalledWith(
      "Delete coupon SAVE10? This cannot be undone."
    );
    expect(removeCoupon).not.toHaveBeenCalled();
  });

  it("reports a failed coupon deletion", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    removeCoupon.mockRejectedValue(new Error("Could not delete the coupon"));
    useAdminCoupons.mockReturnValue(
      couponsState({
        data: {
          coupons: [makeCoupon()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Delete SAVE10" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not delete the coupon")
    );
    expect(screen.getByRole("button", { name: "Delete SAVE10" })).toBeEnabled();
  });

  it("returns to the previous page after deleting the last coupon there", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    useAdminCoupons.mockImplementation(({ page = 1 } = {}) =>
      couponsState({
        data: {
          coupons: [makeCoupon({ _id: `coupon-${page}` })],
          total: 11,
          page,
          pageSize: 10,
          totalPages: 2,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(useAdminCoupons).toHaveBeenLastCalledWith({
        page: 2,
        search: "",
        isActive: "",
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete SAVE10" }));

    await waitFor(() => expect(removeCoupon).toHaveBeenCalledWith("coupon-2"));
    await waitFor(() =>
      expect(useAdminCoupons).toHaveBeenLastCalledWith({
        page: 1,
        search: "",
        isActive: "",
      })
    );
  });

  it("disables the delete button while a deletion is pending", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    let resolveDelete;
    removeCoupon.mockReturnValue(
      new Promise((resolve) => {
        resolveDelete = resolve;
      })
    );
    useAdminCoupons.mockReturnValue(
      couponsState({
        data: {
          coupons: [makeCoupon()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    const deleteButton = screen.getByRole("button", {
      name: "Delete SAVE10",
    });
    fireEvent.click(deleteButton);

    await waitFor(() => expect(deleteButton).toBeDisabled());
    expect(screen.getByText("Deleting…")).toBeInTheDocument();

    await act(async () => {
      resolveDelete({ success: true });
    });

    await waitFor(() => expect(deleteButton).toBeEnabled());
  });

  it("paginates through coupons", async () => {
    useAdminCoupons.mockImplementation(({ page = 1 } = {}) =>
      couponsState({
        data: {
          coupons: [makeCoupon({ _id: `coupon-${page}` })],
          total: 25,
          page,
          pageSize: 10,
          totalPages: 3,
        },
      })
    );

    renderPage();

    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(screen.getByText("Page 2 of 3")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Previous" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    await waitFor(() => expect(screen.getByText("Page 1 of 3")).toBeInTheDocument());
  });
});
