import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAdminCoupons", () => ({
  useAdminCoupon: vi.fn(),
  useCreateCoupon: vi.fn(),
  useUpdateCoupon: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminCouponFormPage from "@/pages/AdminCouponFormPage";
import {
  useAdminCoupon,
  useCreateCoupon,
  useUpdateCoupon,
} from "@/hooks/useAdminCoupons";
import { toast } from "sonner";

const makeCoupon = (overrides = {}) => ({
  _id: "c1",
  code: "SAVE10",
  discountType: "percentage",
  value: 10,
  minOrderValue: 1000,
  maxDiscount: 500,
  expiresAt: "2030-01-15T00:00:00.000Z",
  isActive: true,
  ...overrides,
});

const couponState = (overrides = {}) => ({
  data: makeCoupon(),
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

let createCoupon;
let updateCoupon;

const renderPage = (entry = "/admin/coupons/new") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/admin/coupons/new"
          element={<AdminCouponFormPage />}
        />
        <Route
          path="/admin/coupons/:couponId/edit"
          element={<AdminCouponFormPage />}
        />
        <Route path="/admin/coupons" element={<p>Coupons list</p>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  createCoupon = vi
    .fn()
    .mockResolvedValue({ success: true, coupon: makeCoupon() });
  updateCoupon = vi
    .fn()
    .mockResolvedValue({ success: true, coupon: makeCoupon() });
  useAdminCoupon.mockReturnValue(couponState());
  useCreateCoupon.mockReturnValue({
    mutateAsync: createCoupon,
    isPending: false,
  });
  useUpdateCoupon.mockReturnValue({
    mutateAsync: updateCoupon,
    isPending: false,
  });
});

describe("AdminCouponFormPage", () => {
  it("shows a loader while an edited coupon is loading", () => {
    useAdminCoupon.mockReturnValue(
      couponState({ data: undefined, isPending: true })
    );

    renderPage("/admin/coupons/c1/edit");

    expect(screen.getByRole("status")).toHaveTextContent("Loading coupon…");
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminCoupon.mockReturnValue(
      couponState({
        data: undefined,
        isError: true,
        error: new Error("Could not load the coupon"),
        refetch,
      })
    );

    renderPage("/admin/coupons/c1/edit");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load the coupon"
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows a not-found state when the coupon is missing", () => {
    useAdminCoupon.mockReturnValue(couponState({ data: null }));

    renderPage("/admin/coupons/c1/edit");

    expect(screen.getByRole("alert")).toHaveTextContent("Coupon not found");
  });

  it("creates a coupon with parsed values and navigates back", async () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Create Coupon" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Discount Type")).toHaveValue("percentage");
    expect(screen.getByLabelText("Active")).toBeChecked();

    await expectAccessible();

    fireEvent.change(screen.getByLabelText("Coupon Code"), {
      target: { value: "  save10  " },
    });
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText("Minimum Order Value"), {
      target: { value: "1000" },
    });
    fireEvent.change(screen.getByLabelText("Maximum Discount"), {
      target: { value: "500" },
    });
    fireEvent.change(screen.getByLabelText("Expires At"), {
      target: { value: "2030-01-31" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Coupon" }));

    await waitFor(() =>
      expect(createCoupon).toHaveBeenCalledWith({
        code: "save10",
        discountType: "percentage",
        value: 10,
        minOrderValue: 1000,
        maxDiscount: 500,
        expiresAt: "2030-01-31T23:59:59.999Z",
        isActive: true,
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Coupon created successfully");
    expect(await screen.findByText("Coupons list")).toBeInTheDocument();
  });

  it("prefills and updates an existing coupon", async () => {
    useAdminCoupon.mockReturnValue(
      couponState({ data: makeCoupon({ isActive: false }) })
    );

    renderPage("/admin/coupons/c1/edit");

    expect(
      screen.getByRole("heading", { name: "Edit Coupon" })
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Coupon Code")).toHaveValue("SAVE10")
    );
    expect(screen.getByLabelText("Discount Type")).toHaveValue("percentage");
    expect(screen.getByLabelText("Value")).toHaveValue(10);
    expect(screen.getByLabelText("Minimum Order Value")).toHaveValue(1000);
    expect(screen.getByLabelText("Maximum Discount")).toHaveValue(500);
    expect(screen.getByLabelText("Expires At")).toHaveValue("2030-01-15");
    expect(screen.getByLabelText("Active")).not.toBeChecked();

    fireEvent.change(screen.getByLabelText("Coupon Code"), {
      target: { value: "FLAT250" },
    });
    fireEvent.change(screen.getByLabelText("Discount Type"), {
      target: { value: "fixed" },
    });
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "250" },
    });
    fireEvent.click(screen.getByLabelText("Active"));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(updateCoupon).toHaveBeenCalledWith({
        couponId: "c1",
        coupon: {
          code: "FLAT250",
          discountType: "fixed",
          value: 250,
          minOrderValue: 1000,
          maxDiscount: 500,
          expiresAt: "2030-01-15T23:59:59.999Z",
          isActive: true,
        },
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Coupon updated successfully");
    expect(await screen.findByText("Coupons list")).toBeInTheDocument();
  });

  it("blocks a percentage coupon above 100 before submitting", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Coupon Code"), {
      target: { value: "BAD" },
    });
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "150" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Coupon" }));

    expect(
      await screen.findByText("Percentage coupons cannot exceed 100")
    ).toBeInTheDocument();
    expect(createCoupon).not.toHaveBeenCalled();
  });

  it("blocks negative minimum order and maximum discount values", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Coupon Code"), {
      target: { value: "BAD" },
    });
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText("Minimum Order Value"), {
      target: { value: "-5" },
    });
    fireEvent.change(screen.getByLabelText("Maximum Discount"), {
      target: { value: "-2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Coupon" }));

    expect(
      await screen.findByText("Minimum order value cannot be negative")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Maximum discount cannot be negative")
    ).toBeInTheDocument();
    expect(createCoupon).not.toHaveBeenCalled();
  });

  it("surfaces an API error and stays on the form", async () => {
    createCoupon.mockRejectedValue(new Error("A record with this code already exists"));
    renderPage();

    fireEvent.change(screen.getByLabelText("Coupon Code"), {
      target: { value: "SAVE10" },
    });
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Coupon" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A record with this code already exists"
    );
    expect(toast.error).toHaveBeenCalledWith(
      "A record with this code already exists"
    );
    expect(screen.queryByText("Coupons list")).not.toBeInTheDocument();
  });
});
