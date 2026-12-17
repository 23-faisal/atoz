import { Router } from "express";
import registerUser, {
  changePassword,
  forgotPassword,
  getUserProfile,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshAccessToken,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from "../controllers/user.controller.js";
import getAddresses from "../controllers/addresses/getAddresses.controller.js";
import createAddress from "../controllers/addresses/createAddress.controller.js";
import editAddress from "../controllers/addresses/editAddress.controller.js";
import removeAddress from "../controllers/addresses/deleteAddress.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import { authRateLimiter } from "../middlewares/rateLimit.middleware.js";

const userRouter = Router();

export default userRouter;

// route @api/users/

// register user

userRouter.post("/register", authRateLimiter, registerUser);

// verify the email address from an emailed token

userRouter.post("/verify-email", authRateLimiter, verifyEmail);

// resend the verification email (signed-in users only)

userRouter.post(
  "/resend-verification",
  authRateLimiter,
  authMiddleware,
  resendVerificationEmail
);

// request a password-reset email (generic response)

userRouter.post("/forgot-password", authRateLimiter, forgotPassword);

// complete a password reset from an emailed token

userRouter.post("/reset-password", authRateLimiter, resetPassword);

// login user

userRouter.post("/login", authRateLimiter, loginUser);

// rotate the refresh session (cookie-only; no access token needed)

userRouter.post("/refresh", authRateLimiter, refreshAccessToken);

// profile

userRouter.get("/profile", authMiddleware, getUserProfile);

// change the signed-in user's password

userRouter.post("/password", authMiddleware, authRateLimiter, changePassword);

// saved addresses (scoped to the signed-in user)

userRouter.get("/addresses", authMiddleware, getAddresses);
userRouter.post("/addresses", authMiddleware, createAddress);
userRouter.patch("/addresses/:addressId", authMiddleware, editAddress);
userRouter.delete("/addresses/:addressId", authMiddleware, removeAddress);

// logout

userRouter.post("/logout", logoutUser);

// log out of every device (requires authentication)

userRouter.post("/logout-all", authMiddleware, logoutAllSessions);
