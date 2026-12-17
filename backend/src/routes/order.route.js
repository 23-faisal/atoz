import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import isAdmin from "../middlewares/isAdmin.middleware.js";
import createOrder from "../controllers/orders/createOrder.controller.js";
import getMyOrders from "../controllers/orders/getMyOrders.controller.js";
import getOrderById from "../controllers/orders/getOrderById.controller.js";
import getAllOrders from "../controllers/orders/getAllOrders.controller.js";
import updateOrderStatusController from "../controllers/orders/updateOrderStatus.controller.js";
import cancelOrderController from "../controllers/orders/cancelOrder.controller.js";
import refundOrderController from "../controllers/orders/refundOrder.controller.js";

const ordersRouter = Router();

// @api/orders
// @desc create an order from the current cart

ordersRouter.post("/", authMiddleware, createOrder);

// @api/orders
// @desc list the authenticated user's orders

ordersRouter.get("/", authMiddleware, getMyOrders);

// @api/orders/admin/all
// @desc list every order (admin only)

ordersRouter.get("/admin/all", authMiddleware, isAdmin, getAllOrders);

// @api/orders/:id/cancel
// @desc cancel one of the authenticated user's pending, unpaid orders

ordersRouter.patch("/:id/cancel", authMiddleware, cancelOrderController);

// @api/orders/:id/refund
// @desc record the refund for a flagged order (admin only)

ordersRouter.patch(
  "/:id/refund",
  authMiddleware,
  isAdmin,
  refundOrderController
);

// @api/orders/:id
// @desc fetch one of the authenticated user's orders

ordersRouter.get("/:id", authMiddleware, getOrderById);

// @api/orders/:id/status
// @desc move an order through its allowed statuses (admin only)

ordersRouter.patch(
  "/:id/status",
  authMiddleware,
  isAdmin,
  updateOrderStatusController
);

export default ordersRouter;
