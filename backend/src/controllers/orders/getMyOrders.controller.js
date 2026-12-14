import Order from "../../models/order.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/orders
 *
 * Returns the authenticated user's orders, newest first.
 */
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({
      createdAt: -1,
      _id: -1,
    });

    res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getMyOrders;
