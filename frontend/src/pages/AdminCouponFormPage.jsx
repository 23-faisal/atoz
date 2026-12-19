import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  useAdminCoupon,
  useCreateCoupon,
  useUpdateCoupon,
} from "@/hooks/useAdminCoupons";

const toNumber = (value) => {
  if (
    value === "" ||
    value === null ||
    value === undefined ||
    (typeof value === "number" && Number.isNaN(value))
  ) {
    return undefined;
  }

  return value;
};

const optionalNonNegative = (label) =>
  z.preprocess(
    toNumber,
    z
      .number({ error: `${label} must be a number` })
      .min(0, `${label} cannot be negative`)
      .optional()
  );

const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Coupon code is required")
      .max(40, "Coupon code is too long"),
    discountType: z.enum(["percentage", "fixed"]),
    value: z.preprocess(
      toNumber,
      z
        .number({
          error: (issue) =>
            issue.input === undefined
              ? "Value is required"
              : "Value must be a number",
        })
        .min(0.01, "Value must be at least 0.01")
    ),
    minOrderValue: optionalNonNegative("Minimum order value"),
    maxDiscount: optionalNonNegative("Maximum discount"),
    expiresAt: z
      .string()
      .optional()
      .refine(
        (value) =>
          !value ||
          /^\d{4}-\d{2}-\d{2}$/.test(value) &&
            !Number.isNaN(new Date(`${value}T23:59:59.999Z`).getTime()),
        "Enter a valid date"
      ),
    isActive: z.boolean().optional(),
  })
  .superRefine((coupon, ctx) => {
    if (
      coupon.discountType === "percentage" &&
      typeof coupon.value === "number" &&
      coupon.value > 100
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Percentage coupons cannot exceed 100",
      });
    }
  });

const EMPTY_FORM = {
  code: "",
  discountType: "percentage",
  value: "",
  minOrderValue: "",
  maxDiscount: "",
  expiresAt: "",
  isActive: true,
};

const toDateInputValue = (value) => {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const couponToFormValues = (coupon) => ({
  code: coupon.code ?? "",
  discountType: coupon.discountType ?? "percentage",
  value: coupon.value ?? "",
  minOrderValue: coupon.minOrderValue ?? "",
  maxDiscount: coupon.maxDiscount ?? "",
  expiresAt: toDateInputValue(coupon.expiresAt),
  isActive: coupon.isActive ?? true,
});

const AdminCouponFormPage = () => {
  const { couponId } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(couponId);
  const [submitError, setSubmitError] = useState("");
  const {
    data: coupon,
    isPending,
    isError,
    error,
    refetch,
  } = useAdminCoupon(couponId);
  const { mutateAsync: createCoupon, isPending: isCreating } =
    useCreateCoupon();
  const { mutateAsync: updateCoupon, isPending: isUpdating } =
    useUpdateCoupon();
  const isSaving = isCreating || isUpdating;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(couponSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    if (isEdit && coupon) {
      reset(couponToFormValues(coupon));
    }
  }, [coupon, isEdit, reset]);

  const onSubmit = async (data) => {
    setSubmitError("");

    const payload = {
      code: data.code,
      discountType: data.discountType,
      value: data.value,
      minOrderValue: data.minOrderValue ?? 0,
      maxDiscount: data.maxDiscount ?? 0,
      expiresAt: data.expiresAt ? `${data.expiresAt}T23:59:59.999Z` : null,
      isActive: Boolean(data.isActive),
    };

    try {
      if (isEdit) {
        await updateCoupon({ couponId, coupon: payload });
        toast.success("Coupon updated successfully");
      } else {
        await createCoupon(payload);
        toast.success("Coupon created successfully");
      }

      navigate("/admin/coupons");
    } catch (err) {
      const message = err?.message || "Could not save the coupon";
      setSubmitError(message);
      toast.error(message);
    }
  };

  const showLoader = isEdit && isPending;
  const showError = isEdit && isError;
  const showNotFound = isEdit && !isPending && !isError && !coupon;
  const showForm = !isEdit || (!isPending && !isError && Boolean(coupon));

  return (
    <div className="mx-auto max-w-3xl rounded p-4 shadow-md md:p-6">
      <div className="mb-6">
        <Link
          to="/admin/coupons"
          className="text-sm text-slate-600 hover:underline"
        >
          ← Back to coupons
        </Link>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">
          {isEdit ? "Edit Coupon" : "Create Coupon"}
        </h1>
      </div>

      {showLoader && <Loader message="Loading coupon…" />}

      {showError && (
        <ErrorState
          message={error?.message || "Could not load the coupon"}
          onRetry={refetch}
        />
      )}

      {showNotFound && (
        <ErrorState
          message="Coupon not found"
          onRetry={refetch}
          retryLabel="Reload"
        />
      )}

      {showForm && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {submitError && (
            <p role="alert" className="mb-4 text-sm text-red-600">
              {submitError}
            </p>
          )}

          <div className="mb-4">
            <Label htmlFor="coupon-code">Coupon Code</Label>
            <Input
              id="coupon-code"
              type="text"
              placeholder="e.g. SAVE10"
              {...register("code")}
            />
            {errors.code && (
              <p className="text-sm text-red-600">{errors.code.message}</p>
            )}
          </div>

          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="coupon-discount-type">Discount Type</Label>
              <select
                id="coupon-discount-type"
                className="mt-1 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                {...register("discountType")}
              >
                <option value="percentage">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
              {errors.discountType && (
                <p className="text-sm text-red-600">
                  {errors.discountType.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="coupon-value">Value</Label>
              <Input
                id="coupon-value"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 10"
                {...register("value", { valueAsNumber: true })}
              />
              {errors.value && (
                <p className="text-sm text-red-600">{errors.value.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="coupon-min-order">Minimum Order Value</Label>
              <Input
                id="coupon-min-order"
                type="number"
                step="0.01"
                min="0"
                placeholder="0"
                {...register("minOrderValue", { valueAsNumber: true })}
              />
              {errors.minOrderValue && (
                <p className="text-sm text-red-600">
                  {errors.minOrderValue.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="coupon-max-discount">Maximum Discount</Label>
              <Input
                id="coupon-max-discount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0"
                {...register("maxDiscount", { valueAsNumber: true })}
              />
              {errors.maxDiscount && (
                <p className="text-sm text-red-600">
                  {errors.maxDiscount.message}
                </p>
              )}
            </div>
          </div>

          <div className="mb-4">
            <Label htmlFor="coupon-expires-at">Expires At</Label>
            <Input
              id="coupon-expires-at"
              type="date"
              {...register("expiresAt")}
            />
            <p className="mt-1 text-xs text-slate-500">
              Optional. The coupon expires at the end of this day (UTC).
            </p>
            {errors.expiresAt && (
              <p className="text-sm text-red-600">
                {errors.expiresAt.message}
              </p>
            )}
          </div>

          <div className="mb-6 flex items-center gap-2">
            <input
              id="coupon-active"
              type="checkbox"
              className="h-4 w-4"
              {...register("isActive")}
            />
            <Label htmlFor="coupon-active">Active</Label>
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving…"
                : isEdit
                  ? "Save Changes"
                  : "Create Coupon"}
            </Button>
            <Link to="/admin/coupons">
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default AdminCouponFormPage;
