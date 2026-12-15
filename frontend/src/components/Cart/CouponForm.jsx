import { useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { useValidateCoupon } from "@/hooks/useCoupons";

/**
 * Apply or remove a coupon during checkout.
 *
 * Validation is delegated to the backend, which computes the discount from the
 * current cart; this component only previews the returned numbers.
 */
const CouponForm = ({ appliedCoupon, onApplied, onRemove }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const { mutateAsync: validate, isPending } = useValidateCoupon();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const trimmed = code.trim();

    if (!trimmed) {
      setError("Please enter a coupon code.");
      return;
    }

    try {
      const result = await validate(trimmed);
      const appliedCode = result?.coupon?.code ?? trimmed.toUpperCase();

      onApplied({
        code: appliedCode,
        itemsPrice: result?.itemsPrice,
        discountAmount: result?.discountAmount ?? 0,
        totalPrice: result?.totalPrice,
      });
      setCode("");
      toast.success(`Coupon ${appliedCode} applied.`);
    } catch (validationError) {
      setError(validationError?.message || "Could not apply this coupon");
    }
  };

  if (appliedCoupon) {
    return (
      <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-green-800">
            Coupon{" "}
            <span className="font-semibold">{appliedCoupon.code}</span> applied
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onRemove}>
            Remove
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mb-4" noValidate>
      <label
        htmlFor="coupon-code"
        className="mb-1 block text-sm text-slate-700"
      >
        Coupon code
      </label>
      <div className="flex gap-2">
        <Input
          id="coupon-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="e.g. SAVE10"
          autoComplete="off"
        />
        <Button type="submit" variant="outline" disabled={isPending}>
          {isPending ? "Applying…" : "Apply"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      )}
    </form>
  );
};

export default CouponForm;
