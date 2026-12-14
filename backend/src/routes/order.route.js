import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import createOrder from "../controllers/orders/createOrder.controller.js";
import getMyOrders from "../controllers/orders/getMyOrders.controller.js";
import getOrderById from "../controllers/orders/getOrderById.controller.js";

const ordersRouter = Router();

// @api/orders
// @desc create an order from the current cart

ordersRouter.post("/", authMiddleware, createOrder);

// @api/orders
// @desc list the authenticated user's orders

ordersRouter.get("/", authMiddleware, getMyOrders);

// @api/orders/:id
// @desc fetch one of the authenticated user's orders

ordersRouter.get("/:id", authMiddleware, getOrderById);

export default ordersRouter;
