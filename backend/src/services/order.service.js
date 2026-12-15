import Cart from "../models/cart.model.js";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import mongoose from "mongoose";
import errorHandler from "../utils/errorHandler.js";
import { getEffectivePrice } from "./cart.service.js";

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
}) => {
  if (!user) {
    throw errorHandler(401, "Authentication required");
  }

  const cart = await Cart.findOne({ user });

  if (!cart || cart.products.length === 0) {
    throw errorHandler(400, "Your cart is empty");
  }

  const products = await Product.find({
    _id: { $in: cart.products.map((line) => line.productId) },
  });
  const productsById = new Map(
    products.map((product) => [String(product._id), product])
  );

  const items = cart.products.map((line) => {
    const product = productsById.get(String(line.productId));

    if (!product) {
      throw errorHandler(
        400,
        "A product in your cart is no longer available"
      );
    }

    const quantity = Number(line.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      throw errorHandler(400, "A cart item has an invalid quantity");
    }

    if (quantity > product.countInStock) {
      throw errorHandler(
        400,
        `Only ${product.countInStock} item(s) of ${product.name} are available`
      );
    }

    return {
      productId: product._id,
      name: product.name,
      image: product.images?.[0]?.url,
      price: getEffectivePrice(product),
      size: line.size,
      color: line.color,
      quantity,
    };
  });

  const itemsPrice = roundCurrency(
    items.reduce((total, item) => total + item.price * item.quantity, 0)
  );
  const shippingPrice = 0;
  const taxPrice = 0;
  const totalPrice = roundCurrency(itemsPrice + shippingPrice + taxPrice);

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
      itemsPrice,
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
 * Move an order through its allowed status transitions.
 *
 * Setting the current status again is a no-op so retries are safe.
 */
export const updateOrderStatus = async ({ orderId, status }) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw errorHandler(404, "Order not found");
  }

  const order = await Order.findById(orderId);

  if (!order) {
    throw errorHandler(404, "Order not found");
  }

  if (order.status === status) {
    return order;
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

  return order;
};
