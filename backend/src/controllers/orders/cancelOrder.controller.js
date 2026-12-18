import { cancelOwnOrderWithResult } from "../../services/order.service.js";
import { sendOrderStatusUpdate } from "../../services/orderNotification.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * PATCH /api/orders/:id/cancel
 *
 * A customer can cancel their own order while it is still pending and unpaid.
 * Ownership is enforced in the query, so another customer's order id is
 * indistinguishable from a missing one.
 */
const cancelOrderController = async (req, res, next) => {
  try {
    const { order, changed } = await cancelOwnOrderWithResult({
      orderId: req.params.id,
      userId: req.user._id,
    });

    if (changed) {
      await sendOrderStatusUpdate(order, "cancelled", { user: req.user });
    }

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default cancelOrderController;
