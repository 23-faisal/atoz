import mongoose from "mongoose";
import Order from "../../models/order.model.js";
import { createSslCommerzSession } from "../../services/sslcommerz.service.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import paymentSessionSchema from "../../validator/paymentSession.validator.js";

/**
 * POST /api/payments/session
 *
 * Starts a hosted SSLCommerz checkout for one of the authenticated customer's
 * orders. The amount is read from the stored order, never from the request.
 */
const createPaymentSession = async (req, res, next) => {
  try {
    const { orderId } = paymentSessionSchema.parse(req.body);

    if (!mongoose.isValidObjectId(orderId)) {
      throw errorHandler(404, "Order not found");
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id,
    });

    if (!order) {
      throw errorHandler(404, "Order not found");
    }

    if (order.status === "cancelled") {
      throw errorHandler(400, "Cancelled orders cannot be paid");
    }

    if (order.payment?.status === "paid") {
      throw errorHandler(400, "Order is already paid");
    }

    if (order.payment?.method !== "sslcommerz") {
      throw errorHandler(
        400,
        "This order is not set up for online payment"
      );
    }

    const session = await createSslCommerzSession({
      order,
      customerEmail: req.user.email,
    });

    order.payment.transactionId = session.transactionId;
    order.payment.reference = session.sessionKey;
    await order.save();

    return res.status(200).json({
      success: true,
      message: "Payment session created",
      payment: {
        orderId: order._id,
        transactionId: session.transactionId,
        sessionKey: session.sessionKey,
        gatewayUrl: session.gatewayUrl,
        amount: order.totalPrice,
        currency: "BDT",
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default createPaymentSession;
