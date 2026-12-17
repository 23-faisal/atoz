import { markOrderRefunded } from "../../services/order.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * PATCH /api/orders/:id/refund
 *
 * Admin-only. Records that a flagged payment (money taken for an order that
 * was already cancelled) has been refunded.
 */
const refundOrderController = async (req, res, next) => {
  try {
    const order = await markOrderRefunded({ orderId: req.params.id });

    res.status(200).json({
      success: true,
      message: "Order marked as refunded",
      order,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default refundOrderController;
