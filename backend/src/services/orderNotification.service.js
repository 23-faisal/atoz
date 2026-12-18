import User from "../models/user.model.js";
import {
  getEmailConfig,
  sendOrderConfirmationEmail,
  sendOrderStatusEmail,
} from "./email.service.js";

export const ORDER_EMAIL_PATH = "/orders";

export const buildOrderUrl = (order, appUrl) => {
  const orderId = String(order?._id ?? order?.id ?? "").trim();

  if (!orderId) {
    throw new Error("order is required");
  }

  return `${String(appUrl).replace(/\/+$/, "")}${ORDER_EMAIL_PATH}/${encodeURIComponent(orderId)}/confirmation`;
};

const emailRecipient = (user) => {
  if (!user || typeof user !== "object" || !user.email) {
    return null;
  }

  return { name: user.name, email: user.email };
};

/**
 * Resolve the customer who should receive an order email.
 *
 * Callers with a loaded user (customer cancellation, order creation) pass it
 * directly; admin status updates and payment callbacks only carry the order's
 * user id, so the recipient is loaded without changing the API response shape.
 */
export const resolveOrderRecipient = async (order, user) => {
  const provided = emailRecipient(user);

  if (provided) {
    return provided;
  }

  const orderUser = order?.user;

  if (orderUser && typeof orderUser === "object" && !orderUser._bsontype) {
    const populated = emailRecipient(orderUser);

    if (populated) {
      return populated;
    }
  }

  if (!orderUser) {
    return null;
  }

  const loaded = await User.findById(orderUser).select("name email").lean();

  return emailRecipient(loaded);
};

const logDeliveryFailure = (logger, { type, order, user }) => {
  logger?.warn?.(
    JSON.stringify({
      level: "warn",
      event: "email_delivery_failed",
      type,
      userId: String(user?._id ?? order?.user?._id ?? order?.user ?? ""),
      orderId: String(order?._id ?? ""),
    })
  );
};

const sendBestEffort = async ({
  type,
  order,
  user,
  logger,
  config,
  transportOptions,
  send,
  extra = {},
}) => {
  let recipient = null;

  try {
    const emailConfig = config ?? getEmailConfig();

    recipient = await resolveOrderRecipient(order, user);

    if (!recipient) {
      throw new Error("Order recipient not found");
    }

    const orderUrl = buildOrderUrl(order, emailConfig.appUrl);
    const result = await send(
      {
        to: recipient.email,
        name: recipient.name,
        order,
        orderUrl,
        ...extra,
      },
      transportOptions
    );

    return { ok: true, skipped: Boolean(result?.skipped) };
  } catch {
    logDeliveryFailure(logger ?? console, {
      type,
      order,
      user: user ?? recipient,
    });
    return { ok: false, skipped: false };
  }
};

/**
 * Send the order-confirmation email without letting delivery failures fail or
 * roll back order creation. The log entry omits the customer address and order
 * contents.
 */
export const sendOrderConfirmation = async (
  order,
  {
    user,
    logger = console,
    config,
    transportOptions,
    send = sendOrderConfirmationEmail,
  } = {}
) =>
  sendBestEffort({
    type: "order_confirmation",
    order,
    user,
    logger,
    config,
    transportOptions,
    send,
  });

/**
 * Send one order-status update email. Callers must invoke this only after a
 * real status transition so idempotent retries never send duplicates.
 */
export const sendOrderStatusUpdate = async (
  order,
  status,
  {
    user,
    logger = console,
    config,
    transportOptions,
    send = sendOrderStatusEmail,
  } = {}
) =>
  sendBestEffort({
    type: "order_status",
    order,
    user,
    logger,
    config,
    transportOptions,
    send,
    extra: { status },
  });
