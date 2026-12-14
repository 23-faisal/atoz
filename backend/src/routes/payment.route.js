import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import createPaymentSession from "../controllers/payments/createPaymentSession.controller.js";
import sslcommerzIpn from "../controllers/payments/sslcommerzIpn.controller.js";

const paymentRouter = Router();

// @api/payments/ipn
// @desc public SSLCommerz instant payment notification

paymentRouter.post("/ipn", sslcommerzIpn);

// @api/payments/session
// @desc start an SSLCommerz hosted checkout for one of my orders

paymentRouter.post("/session", authMiddleware, createPaymentSession);

export default paymentRouter;
