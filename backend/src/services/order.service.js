import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import mongoose from "mongoose";
import errorHandler from "../utils/errorHandler.js";
import { buildCartItems } from "./cart.service.js";
import { validateCouponForSubtotal } from "./coupon.service.js";

export const ALLOWED_STATUS_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const roundCurrency = (value) => Math.round(value * 100) / 100;

/**
 * Take units out of stock atomically for every order item.
 *
 * Each `findOneAndUpdate` only decrements when enough stock is still present,
 * so two concurrent checkouts cannot buy the same unit. If any line fails, the
 * lines reserved before it are returned before the error is re-thrown.
 */
export const reserveStock = async (items = []) => {
  const reserved = [];

  try {
    for (const item of items) {
      const product = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          countInStock: { $gte: item.quantity },
        },
        { $inc: { countInStock: -item.quantity } },
        { returnDocument: "after" }
      );

      if (!product) {
        const current = await Product.findById(item.productId);
        const available = Math.max(Number(current?.countInStock ?? 0), 0);

        throw errorHandler(
          400,
          `Only ${available} item(s) of ${item.name} are available`
        );
      }

      reserved.push(item);
    }
  } catch (error) {
    await releaseStock(reserved);
    throw error;
  }

  return reserved;
};

/**
 * Return previously reserved units to the catalogue.
 *
 * Missing products are skipped by `bulkWrite` (no document matches), which is
 * the safest outcome if a product was deleted after an order was placed.
 */
export const releaseStock = async (items = []) => {
  if (!items.length) {
    return;
  }

  await Product.bulkWrite(
    items.map((item) => ({
      updateOne: {
        filter: { _id: item.productId },
        update: { $inc: { countInStock: item.quantity } },
      },
    }))
  );
};

/**
 * Build an order from the user's stored cart.
 *
 * Prices, names, and stock always come from the catalogue; anything the client
 * sends about items or totals is ignored. The cart is cleared only after the
 * order has been persisted.
 */
export const createOrderFromCart = async ({
  user,
  shippingAddress,
  paymentMethod = "cod",
  couponCode,
}) => {
  if (!user) {
    throw errorHandler(401, "Authentication required");
  }

  const { cart, items, itemsPrice } = await buildCartItems(user);

  let discountAmount = 0;
  let appliedCouponCode;

  if (couponCode) {
    const { coupon, discount } = await validateCouponForSubtotal({
      code: couponCode,
      subtotal: itemsPrice,
    });

    discountAmount = discount;
    appliedCouponCode = coupon.code;
  }

  const shippingPrice = 0;
  const taxPrice = 0;
  const totalPrice = roundCurrency(
    itemsPrice - discountAmount + shippingPrice + taxPrice
  );

  const reserved = await reserveStock(items);

  let order;

  try {
    order = await Order.create({
      user,
      items,
      shippingAddress,
      payment: {
        method: paymentMethod,
        status: "pending",
      },
      couponCode: appliedCouponCode,
      itemsPrice,
      discountAmount,
      shippingPrice,
      taxPrice,
      totalPrice,
      stockReserved: true,
    });
  } catch (error) {
    // Never keep units reserved for an order that was not saved.
    await releaseStock(reserved);
    throw error;
  }

  cart.products = [];
  cart.totalPrice = 0;
  await cart.save();

  return order;
};

/**
 * Move an order through its allowed status transitions and report whether the
 * status actually changed, so notifications are not sent for idempotent no-ops.
 *
 * Setting the current status again is a no-op so retries are safe.
 */
export const updateOrderStatusWithResult = async ({ orderId, status }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw errorHandler(404, "Order not found");
  }

  const order = await Order.findById(orderId);

  if (!order) {
    throw errorHandler(404, "Order not found");
  }

  if (order.status === status) {
    return { order, changed: false };
  }

  const allowed = ALLOWED_STATUS_TRANSITIONS[order.status] ?? [];

  if (!allowed.includes(status)) {
    throw errorHandler(
      400,
      `Cannot change order status from ${order.status} to ${status}`
    );
  }

  if (status === "cancelled" && order.stockReserved && !order.stockRestored) {
    await releaseStock(order.items);
    order.stockRestored = true;
  }

  order.status = status;
  await order.save();

  return { order, changed: true };
};

export const updateOrderStatus = async (input) =>
  (await updateOrderStatusWithResult(input)).order;

/**
 * Cancel one of the caller's own orders before it is paid or processed.
 *
 * The status flip is claimed atomically, so two racing cancels cannot release
 * the reserved stock twice. A second cancel is an idempotent success, and the
 * caller can never see whether another customer's order exists.
 */
export const cancelOwnOrderWithResult = async ({ orderId, userId }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw errorHandler(404, "Order not found");
  }

  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      user: userId,
      status: "pending",
      "payment.status": { $ne: "paid" },
    },
    { $set: { status: "cancelled" } },
    { returnDocument: "after" }
  );

  if (!order) {
    const existing = await Order.findOne({ _id: orderId, user: userId });

    if (!existing) {
      throw errorHandler(404, "Order not found");
    }

    if (existing.status === "cancelled") {
      return { order: existing, changed: false };
    }

    if (existing.payment?.status === "paid") {
      throw errorHandler(409, "A paid order cannot be cancelled");
    }

    throw errorHandler(409, "Only pending orders can be cancelled");
  }

  if (order.stockReserved && !order.stockRestored) {
    await releaseStock(order.items);
    order.stockRestored = true;
    await order.save();
  }

  return { order, changed: true };
};

export const cancelOwnOrder = async (input) =>
  (await cancelOwnOrderWithResult(input)).order;

/**
 * Mark a flagged order as refunded after an administrator has sent the money
 * back. Orders without the flag are rejected rather than silently mutated.
 */
export const markOrderRefunded = async ({ orderId }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw errorHandler(404, "Order not found");
  }

  const order = await Order.findOneAndUpdate(
    { _id: orderId, "payment.needsRefund": true },
    {
      $set: {
        "payment.status": "refunded",
        "payment.needsRefund": false,
        "payment.refundedAt": new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!order) {
    const existing = await Order.findById(orderId);

    if (!existing) {
      throw errorHandler(404, "Order not found");
    }

    throw errorHandler(409, "This order does not need a refund");
  }

  return order;
};
