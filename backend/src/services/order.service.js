import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import mongoose from "mongoose";
import errorHandler from "../utils/errorHandler.js";
import {
  buildCartItems,
  claimCartForCheckout,
  clearCartAfterCheckout,
  releaseCartCheckoutClaim,
} from "./cart.service.js";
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

  const claimToken = await claimCartForCheckout(cart._id);
  let reserved = [];
  let order;

  try {
    reserved = await reserveStock(items);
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
    await clearCartAfterCheckout(cart._id, claimToken);
  } catch (error) {
    try {
      // Roll back the order and reservation if the cart could not be
      // finalized, then always release the checkout claim for a retry.
      if (order) {
        await Order.deleteOne({ _id: order._id });
      }

      await releaseStock(reserved);
    } finally {
      await releaseCartCheckoutClaim(cart._id, claimToken);
    }

    throw error;
  }

  return order;
};

const MAX_STATUS_UPDATE_ATTEMPTS = 5;

/**
 * Claim and perform stock restoration for an order exactly once.
 *
 * Multiple paths can cancel an order (customer, admin, failed payment), so the
 * `stockRestored` flag is flipped atomically before touching the catalogue.
 * If the catalogue write fails, the claim is released so a retry can finish.
 */
const restoreReservedStock = async (orderId) => {
  const claimed = await Order.findOneAndUpdate(
    {
      _id: orderId,
      stockReserved: true,
      stockRestored: false,
    },
    { $set: { stockRestored: true } },
    { returnDocument: "after" }
  );

  if (!claimed) {
    return null;
  }

  try {
    await releaseStock(claimed.items);
  } catch (error) {
    await Order.updateOne(
      { _id: orderId, stockRestored: true },
      { $set: { stockRestored: false } }
    );
    throw error;
  }

  return claimed;
};

const assertStatusTransition = (fromStatus, toStatus) => {
  const allowed = ALLOWED_STATUS_TRANSITIONS[fromStatus] ?? [];

  if (!allowed.includes(toStatus)) {
    throw errorHandler(
      400,
      `Cannot change order status from ${fromStatus} to ${toStatus}`
    );
  }
};

/**
 * Move an order through its allowed status transitions and report whether the
 * status actually changed, so notifications are not sent for idempotent no-ops.
 *
 * Each transition is claimed with a conditional update on the status that was
 * read, so concurrent admin/customer/payment transitions cannot both apply or
 * restore stock twice. Setting the current status again is a no-op.
 */
export const updateOrderStatusWithResult = async ({ orderId, status }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw errorHandler(404, "Order not found");
  }

  for (let attempt = 0; attempt < MAX_STATUS_UPDATE_ATTEMPTS; attempt += 1) {
    const order = await Order.findById(orderId);

    if (!order) {
      throw errorHandler(404, "Order not found");
    }

    if (order.status === status) {
      if (status === "cancelled") {
        const restored = await restoreReservedStock(orderId);
        if (restored) {
          return { order: restored, changed: false };
        }
      }

      return { order, changed: false };
    }

    assertStatusTransition(order.status, status);

    const updated = await Order.findOneAndUpdate(
      { _id: orderId, status: order.status },
      { $set: { status } },
      { returnDocument: "after" }
    );

    if (!updated) {
      continue;
    }

    if (status === "cancelled") {
      const restored = await restoreReservedStock(orderId);
      return { order: restored ?? updated, changed: true };
    }

    return { order: updated, changed: true };
  }

  throw errorHandler(
    409,
    "Order status changed while processing the update; please retry"
  );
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
      const restored = await restoreReservedStock(existing._id);
      return { order: restored ?? existing, changed: false };
    }

    if (existing.payment?.status === "paid") {
      throw errorHandler(409, "A paid order cannot be cancelled");
    }

    throw errorHandler(409, "Only pending orders can be cancelled");
  }

  const restored = await restoreReservedStock(order._id);

  return { order: restored ?? order, changed: true };
};

export const cancelOwnOrder = async (input) =>
  (await cancelOwnOrderWithResult(input)).order;

/**
 * Record a failed online payment and cancel the order if it can still be
 * fulfilled.
 *
 * The payment flip excludes paid orders, and the cancellation is a separate
 * atomic transition. A racing verified success is therefore never downgraded,
 * and only one failure callback can cancel the order, restore stock, and send
 * the customer notification.
 */
export const failOrderPaymentWithResult = async ({ orderId }) => {
  const failed = await Order.findOneAndUpdate(
    { _id: orderId, "payment.status": { $ne: "paid" } },
    { $set: { "payment.status": "failed" } },
    { returnDocument: "after" }
  );

  if (!failed) {
    return { order: null, changed: false, alreadyPaid: true };
  }

  const cancelled = await Order.findOneAndUpdate(
    {
      _id: orderId,
      status: { $in: ["pending", "processing"] },
      "payment.status": "failed",
    },
    { $set: { status: "cancelled" } },
    { returnDocument: "after" }
  );

  if (!cancelled) {
    const current = await Order.findById(orderId);
    const restored =
      current?.status === "cancelled"
        ? await restoreReservedStock(orderId)
        : null;

    return {
      order: restored ?? current ?? failed,
      changed: false,
      alreadyPaid: current?.payment?.status === "paid",
    };
  }

  const restored = await restoreReservedStock(orderId);

  return {
    order: restored ?? cancelled,
    changed: true,
    alreadyPaid: false,
  };
};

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
