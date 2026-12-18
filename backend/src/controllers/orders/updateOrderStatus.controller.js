import { updateOrderStatusWithResult } from "../../services/order.service.js";
import { sendOrderStatusUpdate } from "../../services/orderNotification.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import updateOrderStatusSchema from "../../validator/orderStatus.validator.js";

/**
 * PATCH /api/orders/:id/status
 *
 * Admin-only status transition. Invalid transitions are rejected rather than
 * silently persisted.
 */
const updateOrderStatusController = async (req, res, next) => {
  try {
    const { status } = updateOrderStatusSchema.parse(req.body);

    const { order, changed } = await updateOrderStatusWithResult({
      orderId: req.params.id,
      status,
    });

    if (changed) {
      await sendOrderStatusUpdate(order, order.status);
    }

    res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      order,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default updateOrderStatusController;
