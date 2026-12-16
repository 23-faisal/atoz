import { Router } from "express";
import registerUser, {
  getUserProfile,
  loginUser,
  logoutUser,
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

// login user

userRouter.post("/login", authRateLimiter, loginUser);

// profile

userRouter.get("/profile", authMiddleware, getUserProfile);

// saved addresses (scoped to the signed-in user)

userRouter.get("/addresses", authMiddleware, getAddresses);
userRouter.post("/addresses", authMiddleware, createAddress);
userRouter.patch("/addresses/:addressId", authMiddleware, editAddress);
userRouter.delete("/addresses/:addressId", authMiddleware, removeAddress);

// logout

userRouter.post("/logout", logoutUser);
