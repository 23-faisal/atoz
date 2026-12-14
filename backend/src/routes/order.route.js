import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import createOrder from "../controllers/orders/createOrder.controller.js";

const ordersRouter = Router();

// @api/orders
// @desc create an order from the current cart

ordersRouter.post("/", authMiddleware, createOrder);

export default ordersRouter;
