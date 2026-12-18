import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Link, useSearchParams } from "react-router-dom";
import registerImage from "@/assets/register.webp";
import { resetPassword } from "@/api/users";

const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .nonempty("New password is required")
      .min(6, "New password must be at least 6 characters"),
    confirmPassword: z.string().nonempty("Please confirm your new password"),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [status, setStatus] = useState({ type: null, message: "" });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = async ({ newPassword }) => {
    setStatus({ type: null, message: "" });

    try {
      const payload = await resetPassword({ token, newPassword });
      setStatus({
        type: "success",
        message: payload?.message || "Password reset successfully",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message:
          error?.message || "Unable to reset password. Please try again.",
      });
    }
  };

  return (
    <div className=" flex container mx-auto  ">
      <div className="w-full lg:w-1/2 flex-col justify-center items-center p-8 md:p-12 ">
        {/* left side */}
        <div className="w-full  bg-white p-8 rounded-lg border  border-collapse ">
          <div className="flex justify-center mb-6 ">
            <h2 className="text-2xl  font-medium">atoz</h2>
          </div>
          <h2 className="text-2xl font-bold text-center mb-6">
            Reset password
          </h2>

          {!token ? (
            <div className="text-center">
              <p role="alert" className="mb-4 text-sm text-red-500">
                This password reset link is missing a token. Request a new link
                to continue.
              </p>
              <Link
                to="/forgot-password"
                className="text-blue-600 cursor-pointer "
              >
                Request a new reset link
              </Link>
            </div>
          ) : status.type === "success" ? (
            <div className="text-center">
              <p
                role="status"
                className="mb-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800"
              >
                {status.message}
              </p>
              <Link to="/login" className="text-blue-600 cursor-pointer ">
                Go to login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <p className="text-center mb-6 ">
                Choose a new password for your account
              </p>

              {status.type === "error" && (
                <p role="alert" className="mb-4 text-sm text-red-500">
                  {status.message}
                </p>
              )}

              <div className="mb-4 ">
                <Label htmlFor="newPassword" className=" font-semibold mb-3">
                  New password
                </Label>
                <Input
                  type="password"
                  id="newPassword"
                  autoComplete="new-password"
                  className="w-full p-2 border rounded"
                  placeholder="Enter your new password"
                  {...register("newPassword")}
                />
                {errors.newPassword && (
                  <p className="my-1 text-sm text-red-500 ">
                    {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="mb-4 ">
                <Label htmlFor="confirmPassword" className=" font-semibold mb-3">
                  Confirm new password
                </Label>
                <Input
                  type="password"
                  id="confirmPassword"
                  autoComplete="new-password"
                  className="w-full p-2 border rounded"
                  placeholder="Confirm your new password"
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword && (
                  <p className="my-1 text-sm text-red-500 ">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button className="w-full " disabled={isSubmitting}>
                {isSubmitting ? "Resetting..." : "Reset password"}
              </Button>
              <div className="mt-4 lg:mt-6 flex items-center justify-center gap-2  ">
                <p className=" text-center text-sm ">Remember your password?</p>
                <Link to="/login" className="text-blue-600 cursor-pointer ">
                  Log in
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
      {/* right side */}
      <div className="hidden lg:block w-1/2 bg-slate-800">
        <div className="h-full flex flex-col items-center justify-center ">
          <img
            src={registerImage}
            alt="register image"
            className="h-[750px] w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
