import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import loginImage from "@/assets/login.webp";
import { useState } from "react";
import { forgotPassword } from "@/api/users";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .nonempty("Email is required")
    .email("Enter a valid email address"),
});

const ForgotPasswordPage = () => {
  const [status, setStatus] = useState({ type: null, message: "" });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data) => {
    setStatus({ type: null, message: "" });

    try {
      const payload = await forgotPassword(data.email.trim());
      setStatus({
        type: "success",
        message:
          payload?.message ||
          "If an account exists for that email, a password reset link has been sent",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error?.message || "Unable to send reset link. Please try again.",
      });
    }
  };

  return (
    <div className=" flex container mx-auto  ">
      <div className="w-full lg:w-1/2 flex-col justify-center items-center p-8 md:p-12 ">
        {/* left side */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="w-full  bg-white p-8 rounded-lg border  border-collapse "
        >
          <div className="flex justify-center mb-6 ">
            <h2 className="text-2xl  font-medium">atoz</h2>
          </div>
          <h2 className="text-2xl font-bold text-center mb-6">
            Forgot your password? 🔐
          </h2>
          <p className="text-center mb-6 ">
            Enter your email and we&apos;ll send you a reset link
          </p>

          {status.type === "success" && (
            <p
              role="status"
              className="mb-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800"
            >
              {status.message}
            </p>
          )}

          {status.type === "error" && (
            <p role="alert" className="mb-4 text-sm text-red-700">
              {status.message}
            </p>
          )}

          <div className="mb-4 ">
            <Label htmlFor="email" className=" font-semibold mb-3">
              Email
            </Label>
            <Input
              type="email"
              id="email"
              className="w-full p-2 border rounded"
              placeholder="Enter your email"
              {...register("email")}
            />
            {errors.email && (
              <p className="my-1 text-sm text-red-700 ">
                {errors.email.message}
              </p>
            )}
          </div>

          <Button className="w-full " disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send reset link"}
          </Button>
          <div className="mt-4 lg:mt-6 flex items-center justify-center gap-2  ">
            <p className=" text-center text-sm ">Remember your password?</p>
            <Link to="/login" className="text-blue-600 cursor-pointer ">
              Log in
            </Link>
          </div>
        </form>
      </div>
      {/* right side */}
      <div className="hidden lg:block w-1/2 bg-slate-800">
        <div className="h-full flex flex-col items-center justify-center ">
          <img
            src={loginImage}
            alt="login image"
            className="h-[750px] w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
