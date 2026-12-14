import mongoose from "mongoose";
import Order from "../../models/order.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/orders/:id
 *
 * Returns one of the authenticated user's orders. Orders belonging to another
 * user are reported as not found so their existence is not leaked.
 */
const getOrderById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Order fetched successfully",
      order,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getOrderById;
