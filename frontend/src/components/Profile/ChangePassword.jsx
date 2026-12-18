import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChangePassword } from "@/hooks/useChangePassword";

const emptyValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

/**
 * Change-password form for the profile page.
 *
 * The backend re-checks the current password and rejects a repeated one, so
 * the client only catches obvious mistakes (short or mismatched input).
 */
const ChangePassword = () => {
  const changePassword = useChangePassword();
  const [serverError, setServerError] = useState(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm({ defaultValues: emptyValues });

  const onSubmit = async ({ currentPassword, newPassword }) => {
    setSaving(true);
    setServerError(null);

    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      reset(emptyValues);
      toast.success("Password updated");
    } catch (error) {
      setServerError(error?.message || "Could not update the password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="change-password-title"
      className="rounded-lg bg-white p-6 shadow-md"
    >
      <h2 id="change-password-title" className="mb-4 text-xl font-semibold">
        Change password
      </h2>

      {serverError && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          {serverError}
        </p>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="current-password">Current password</label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              {...register("currentPassword", {
                required: "Current password is required",
              })}
            />
            {errors.currentPassword && (
              <p className="text-sm text-red-700">
                {errors.currentPassword.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="new-password">New password</label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              {...register("newPassword", {
                required: "New password is required",
                minLength: {
                  value: 6,
                  message: "New password must be at least 6 characters",
                },
                validate: (value) =>
                  value !== getValues("currentPassword") ||
                  "New password must be different from the current password",
              })}
            />
            {errors.newPassword && (
              <p className="text-sm text-red-700">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="confirm-password">Confirm new password</label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              {...register("confirmPassword", {
                required: "Please confirm the new password",
                validate: (value) =>
                  value === getValues("newPassword") ||
                  "Passwords do not match",
              })}
            />
            {errors.confirmPassword && (
              <p className="text-sm text-red-700">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        <Button type="submit" disabled={saving}>
          {saving ? "Updating…" : "Update password"}
        </Button>
      </form>
    </section>
  );
};

export default ChangePassword;
