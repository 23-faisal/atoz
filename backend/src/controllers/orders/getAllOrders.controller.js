import Order from "../../models/order.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/orders/admin/all
 *
 * Lists every order for administrators, newest first, with the customer's
 * name and email attached for the admin UI.
 */
const getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1, _id: -1 })
      .populate("user", "name email");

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

export default getAllOrders;
