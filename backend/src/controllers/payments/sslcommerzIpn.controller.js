import Order from "../../models/order.model.js";
import {
  getSslCommerzConfig,
  validateSslCommerzPayment,
} from "../../services/sslcommerz.service.js";
import { releaseStock } from "../../services/order.service.js";
import { sendOrderStatusUpdate } from "../../services/orderNotification.service.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import { logPaymentConflict } from "../../utils/logger.js";
import sslcommerzIpnSchema from "../../validator/sslcommerzIpn.validator.js";

const SUCCESS_STATUSES = new Set(["VALID", "VALIDATED"]);
const FAILURE_STATUSES = new Set([
  "FAILED",
  "CANCELLED",
  "EXPIRED",
  "UNATTEMPTED",
]);

const amountsMatch = (left, right) =>
  Math.abs(Number(left) - Number(right)) < 0.01;

/**
 * POST /api/payments/ipn
 *
 * Public SSLCommerz callback. A "valid" status is only trusted after the
 * gateway's validation API confirms the transaction and its amount; duplicate
 * deliveries are idempotent. Failed payments cancel the unpaid order and
 * return its reserved stock.
 */
const sslcommerzIpn = async (req, res, next) => {
  try {
    const payload = sslcommerzIpnSchema.parse(req.body);

    const order = await Order.findOne({
      "payment.transactionId": payload.tran_id,
    });

    if (!order) {
      throw errorHandler(404, "Order not found");
    }

    const config = getSslCommerzConfig();

    if (payload.store_id && payload.store_id !== config.storeId) {
      throw errorHandler(400, "Invalid payment notification");
    }

    if (order.payment?.status === "paid") {
      return res.status(200).json({
        success: true,
        message: "Payment already confirmed",
      });
    }

    if (SUCCESS_STATUSES.has(payload.status)) {
      if (!payload.val_id) {
        throw errorHandler(400, "Payment validation id is required");
      }

      if (
        (payload.amount !== undefined &&
          !amountsMatch(payload.amount, order.totalPrice)) ||
        (payload.currency && payload.currency !== "BDT")
      ) {
        throw errorHandler(400, "Invalid payment notification");
      }

      const validation = await validateSslCommerzPayment({
        valId: payload.val_id,
        config,
      });

      if (
        String(validation.transactionId) !==
          String(order.payment.transactionId) ||
        !amountsMatch(validation.amount, order.totalPrice) ||
        (validation.currency && validation.currency !== "BDT")
      ) {
        throw errorHandler(400, "Invalid payment notification");
      }

      // Only one delivery can flip the order to paid; retries and payments
      // for an order that was already cancelled are no-ops.
      const updated = await Order.findOneAndUpdate(
        {
          _id: order._id,
          "payment.status": { $ne: "paid" },
          status: { $ne: "cancelled" },
        },
        {
          $set: {
            "payment.status": "paid",
            "payment.paidAt": new Date(),
          },
        },
        { returnDocument: "after" }
      );

      if (!updated) {
        const current = await Order.findById(order._id);

        if (current?.status === "cancelled") {
          // The gateway took the money but the order no longer exists in a
          // fulfillable state. Acknowledge so retries stop, flag the order for
          // the admin queue, and leave a clear trace for a manual refund.
          await Order.updateOne(
            { _id: order._id },
            { $set: { "payment.needsRefund": true } }
          );

          logPaymentConflict({
            orderId: order._id,
            transactionId: order.payment.transactionId,
            amount: order.totalPrice,
          });

          return res.status(200).json({
            success: true,
            message: "Payment received for a cancelled order",
          });
        }

        return res.status(200).json({
          success: true,
          message: "Payment already confirmed",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Payment confirmed",
        order: updated,
      });
    }

    if (FAILURE_STATUSES.has(payload.status)) {
      const cancellable = ["pending", "processing"].includes(order.status);

      order.payment.status = "failed";

      if (cancellable && order.stockReserved && !order.stockRestored) {
        await releaseStock(order.items);
        order.stockRestored = true;
      }

      if (cancellable) {
        order.status = "cancelled";
      }

      await order.save();

      if (cancellable) {
        await sendOrderStatusUpdate(order, "cancelled");
      }

      return res.status(200).json({
        success: true,
        message: "Payment marked as failed",
      });
    }

    throw errorHandler(400, "Unsupported payment status");
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default sslcommerzIpn;
