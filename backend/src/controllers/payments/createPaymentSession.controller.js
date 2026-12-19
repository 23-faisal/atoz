import mongoose from "mongoose";
import { startPaymentSession } from "../../services/paymentSession.service.js";
import { createSslCommerzSession } from "../../services/sslcommerz.service.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import paymentSessionSchema from "../../validator/paymentSession.validator.js";

/**
 * POST /api/payments/session
 *
 * Starts a hosted SSLCommerz checkout for one of the authenticated customer's
 * orders. The amount is read from the stored order, never from the request,
 * and repeat requests reuse the stored session instead of creating another.
 */
const createPaymentSession = async (req, res, next) => {
  try {
    const { orderId } = paymentSessionSchema.parse(req.body);

    if (!mongoose.isValidObjectId(orderId)) {
      throw errorHandler(404, "Order not found");
    }

    const { order, session } = await startPaymentSession({
      orderId,
      userId: req.user._id,
      customerEmail: req.user.email,
      createSession: createSslCommerzSession,
    });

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
