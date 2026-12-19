import { randomUUID } from "node:crypto";
import Order from "../models/order.model.js";
import errorHandler from "../utils/errorHandler.js";

const PAYMENT_SESSION_CLAIM_TTL_MS = 2 * 60 * 1000;

const assertOrderPayable = (order) => {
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
    throw errorHandler(400, "This order is not set up for online payment");
  }
};

const storedPaymentSession = (order) => {
  const { status, transactionId, reference, gatewayUrl } =
    order.payment ?? {};

  if (
    status === "pending" &&
    transactionId &&
    reference &&
    gatewayUrl
  ) {
    return {
      transactionId,
      sessionKey: reference,
      gatewayUrl,
    };
  }

  return null;
};

const hasPaymentSessionFields = (order) => {
  const { transactionId, reference, gatewayUrl } = order.payment ?? {};

  return Boolean(transactionId || reference || gatewayUrl);
};

/**
 * Claim one order for a single payment-session creation attempt.
 *
 * The lock is a conditional update: only an unclaimed or expired order can be
 * claimed, so two concurrent requests cannot both call the payment provider.
 */
const claimPaymentSession = async ({ orderId, userId }) => {
  const claimToken = randomUUID();
  const now = new Date();
  const claimed = await Order.findOneAndUpdate(
    {
      _id: orderId,
      user: userId,
      $or: [
        { paymentSessionLockExpiresAt: { $exists: false } },
        { paymentSessionLockExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        paymentSessionLockToken: claimToken,
        paymentSessionLockExpiresAt: new Date(
          now.getTime() + PAYMENT_SESSION_CLAIM_TTL_MS
        ),
      },
    },
    { returnDocument: "after" }
  );

  if (!claimed) {
    throw errorHandler(
      409,
      "Payment session creation is already in progress"
    );
  }

  return claimToken;
};

const releasePaymentSessionClaim = async (orderId, claimToken) => {
  if (!claimToken) {
    return;
  }

  await Order.updateOne(
    { _id: orderId, paymentSessionLockToken: claimToken },
    {
      $unset: {
        paymentSessionLockToken: 1,
        paymentSessionLockExpiresAt: 1,
      },
    }
  );
};

const persistPaymentSession = async ({
  orderId,
  userId,
  claimToken,
  session,
}) =>
  Order.findOneAndUpdate(
    {
      _id: orderId,
      user: userId,
      status: { $ne: "cancelled" },
      "payment.method": "sslcommerz",
      "payment.status": { $ne: "paid" },
      "payment.transactionId": { $exists: false },
      "payment.reference": { $exists: false },
      "payment.gatewayUrl": { $exists: false },
      paymentSessionLockToken: claimToken,
    },
    {
      $set: {
        "payment.transactionId": session.transactionId,
        "payment.reference": session.sessionKey,
        "payment.gatewayUrl": session.gatewayUrl,
      },
      $unset: {
        paymentSessionLockToken: 1,
        paymentSessionLockExpiresAt: 1,
      },
    },
    { returnDocument: "after" }
  );

const resolveSessionConflict = async (orderId, userId) => {
  const current = await Order.findOne({ _id: orderId, user: userId });

  assertOrderPayable(current);

  const existing = storedPaymentSession(current);

  if (existing) {
    return { order: current, session: existing };
  }

  if (hasPaymentSessionFields(current)) {
    throw errorHandler(409, "Payment session already exists");
  }

  throw errorHandler(
    409,
    "Order changed while creating the payment session; please retry"
  );
};

/**
 * Reuse or create exactly one active SSLCommerz session for an order.
 *
 * The stored transaction id/reference/gateway URL are returned on repeat
 * requests without calling the provider again. A single conditional claim
 * prevents overlapping requests from creating multiple provider sessions, and
 * the session is only persisted while the order remains payable.
 */
export const startPaymentSession = async ({
  orderId,
  userId,
  customerEmail,
  createSession,
}) => {
  const order = await Order.findOne({ _id: orderId, user: userId });

  assertOrderPayable(order);

  const existing = storedPaymentSession(order);

  if (existing) {
    return { order, session: existing };
  }

  if (hasPaymentSessionFields(order)) {
    throw errorHandler(409, "Payment session already exists");
  }

  const claimToken = await claimPaymentSession({ orderId, userId });
  let completed = false;

  try {
    const claimedOrder = await Order.findOne({ _id: orderId, user: userId });

    assertOrderPayable(claimedOrder);

    const existingAfterClaim = storedPaymentSession(claimedOrder);

    if (existingAfterClaim) {
      return { order: claimedOrder, session: existingAfterClaim };
    }

    if (hasPaymentSessionFields(claimedOrder)) {
      throw errorHandler(409, "Payment session already exists");
    }

    const session = await createSession({
      order: claimedOrder,
      customerEmail,
    });
    const updated = await persistPaymentSession({
      orderId,
      userId,
      claimToken,
      session,
    });

    if (!updated) {
      return await resolveSessionConflict(orderId, userId);
    }

    completed = true;
    return { order: updated, session };
  } finally {
    if (!completed) {
      await releasePaymentSessionClaim(orderId, claimToken);
    }
  }
};
