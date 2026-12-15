import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import validateCoupon from "../controllers/coupons/validateCoupon.controller.js";

const couponRouter = Router();

// @api/coupons/validate
// @desc preview a coupon against the signed-in customer's cart

couponRouter.post("/validate", authMiddleware, validateCoupon);

export default couponRouter;
