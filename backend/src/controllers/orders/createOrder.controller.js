import { createOrderFromCart } from "../../services/order.service.js";
import { sendOrderConfirmation } from "../../services/orderNotification.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import createOrderSchema from "../../validator/orderSchema.validator.js";

/**
 * POST /api/orders
 *
 * Creates an order from the authenticated user's cart. Totals are computed on
 * the server from current catalogue prices.
 */
const createOrder = async (req, res, next) => {
  try {
    const { shippingAddress, payment, couponCode } = createOrderSchema.parse(
      req.body
    );

    const order = await createOrderFromCart({
      user: req.user?._id,
      shippingAddress,
      paymentMethod: payment?.method,
      couponCode,
    });

    // Delivery is best-effort; a provider failure must never fail the order.
    await sendOrderConfirmation(order, { user: req.user });

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      order,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default createOrder;
