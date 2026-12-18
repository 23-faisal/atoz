import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import loginImage from "@/assets/login.webp";
import { verifyEmail } from "@/api/users";

const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [status, setStatus] = useState(token ? "loading" : "error");
  const [message, setMessage] = useState(
    token ? "" : "This verification link is missing a token."
  );
  const startedRef = useRef(false);

  useEffect(() => {
    if (!token || startedRef.current) {
      return;
    }

    startedRef.current = true;

    verifyEmail(token)
      .then((payload) => {
        setStatus("success");
        setMessage(payload?.message || "Email verified successfully");
      })
      .catch((error) => {
        setStatus("error");
        setMessage(
          error?.message || "Unable to verify email. Please try again."
        );
      });
  }, [token]);

  return (
    <div className=" flex container mx-auto  ">
      <div className="w-full lg:w-1/2 flex-col justify-center items-center p-8 md:p-12 ">
        {/* left side */}
        <div className="w-full  bg-white p-8 rounded-lg border  border-collapse ">
          <div className="flex justify-center mb-6 ">
            <h2 className="text-2xl  font-medium">atoz</h2>
          </div>
          <h2 className="text-2xl font-bold text-center mb-6">
            Email verification
          </h2>

          {status === "loading" && (
            <p role="status" className="text-center mb-6">
              Verifying your email...
            </p>
          )}

          {status === "success" && (
            <div className="text-center">
              <p
                role="status"
                className="mb-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800"
              >
                {message}
              </p>
              <Link to="/login" className="text-blue-600 cursor-pointer ">
                Go to login
              </Link>
            </div>
          )}

          {status === "error" && (
            <div className="text-center">
              <p role="alert" className="mb-4 text-sm text-red-500">
                {message}
              </p>
              <Link to="/login" className="text-blue-600 cursor-pointer ">
                Go to login
              </Link>
            </div>
          )}
        </div>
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

export default VerifyEmailPage;
