import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useCoupons", () => ({
  useValidateCoupon: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import CouponForm from "@/components/Cart/CouponForm";
import { useValidateCoupon } from "@/hooks/useCoupons";
import { toast } from "sonner";

let validate;
let onApplied;
let onRemove;

beforeEach(() => {
  vi.clearAllMocks();

  validate = vi.fn().mockResolvedValue({
    success: true,
    coupon: { code: "SAVE10" },
    itemsPrice: 2000,
    discountAmount: 200,
    totalPrice: 1800,
  });
  onApplied = vi.fn();
  onRemove = vi.fn();

  useValidateCoupon.mockReturnValue({ mutateAsync: validate, isPending: false });
});

const renderForm = (props = {}) =>
  render(
    <CouponForm
      appliedCoupon={null}
      onApplied={onApplied}
      onRemove={onRemove}
      {...props}
    />
  );

describe("CouponForm", () => {
  it("asks for a code before calling the API", () => {
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please enter a coupon code."
    );
    expect(validate).not.toHaveBeenCalled();
  });

  it("applies a trimmed code and reports the server totals", async () => {
    renderForm();

    fireEvent.change(screen.getByLabelText("Coupon code"), {
      target: { value: "  SAVE10  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(validate).toHaveBeenCalledWith("SAVE10"));

    expect(onApplied).toHaveBeenCalledWith({
      code: "SAVE10",
      itemsPrice: 2000,
      discountAmount: 200,
      totalPrice: 1800,
    });
    expect(toast.success).toHaveBeenCalledWith("Coupon SAVE10 applied.");
  });

  it("shows a validation error and keeps the input", async () => {
    validate.mockRejectedValue(new Error("This coupon has expired"));
    renderForm();

    fireEvent.change(screen.getByLabelText("Coupon code"), {
      target: { value: "OLD10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This coupon has expired"
    );
    expect(onApplied).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Coupon code")).toHaveValue("OLD10");
  });

  it("shows an applied coupon and lets the customer remove it", () => {
    renderForm({ appliedCoupon: { code: "SAVE10", discountAmount: 200 } });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Coupon SAVE10 applied"
    );
    expect(screen.queryByLabelText("Coupon code")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
