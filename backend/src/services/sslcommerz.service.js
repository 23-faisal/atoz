import { loadSslCommerzConfig } from "../config/sslcommerz.js";
import errorHandler from "../utils/errorHandler.js";

const GATEWAY_SESSION_PATH = "/gwprocess/v4/api.php";

/**
 * Resolve the validated SSLCommerz configuration for the current environment.
 */
export const getSslCommerzConfig = (env = process.env) =>
  loadSslCommerzConfig(env);

export const buildTransactionId = (order) =>
  `ATOZ-${String(order._id)}-${Date.now()}`;

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Start a hosted SSLCommerz checkout session for a stored order.
 *
 * The amount always comes from the order passed in by the caller (which reads
 * it from MongoDB); nothing supplied by the browser reaches this payload.
 * `fetchImpl` is injectable so tests never touch the network.
 *
 * @returns {Promise<{ transactionId: string, sessionKey: string, gatewayUrl: string }>}
 */
export const createSslCommerzSession = async ({
  order,
  customerEmail,
  config = getSslCommerzConfig(),
  fetchImpl = globalThis.fetch,
  transactionId = order ? buildTransactionId(order) : undefined,
} = {}) => {
  if (!order) {
    throw errorHandler(400, "An order is required to start a payment");
  }

  const amount = Number(order.totalPrice);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw errorHandler(400, "Order total is invalid");
  }

  if (typeof fetchImpl !== "function") {
    throw errorHandler(500, "Payment provider is unavailable");
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const payload = {
    store_id: config.storeId,
    store_passwd: config.storePassword,
    total_amount: amount.toFixed(2),
    currency: "BDT",
    tran_id: transactionId,
    success_url: config.successUrl,
    fail_url: config.failUrl,
    cancel_url: config.cancelUrl,
    ipn_url: config.ipnUrl,
    cus_name: order.shippingAddress?.fullName ?? "AtoZ customer",
    cus_email: customerEmail || "orders@atoz.example",
    cus_phone: order.shippingAddress?.phone ?? "",
    cus_add1: order.shippingAddress?.address ?? "",
    cus_city: order.shippingAddress?.city ?? "",
    cus_country: order.shippingAddress?.country ?? "Bangladesh",
    shipping_method: "NO",
    product_name: items
      .map((item) => item.name)
      .filter(Boolean)
      .join(", ")
      .slice(0, 255),
    product_category: "Fashion",
    product_profile: "general",
    num_of_item: items.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    ),
    // Lets the IPN handler find the order even if the session key changes.
    value_a: String(order._id),
  };

  let response;
  let data;

  try {
    response = await fetchImpl(`${config.baseUrl}${GATEWAY_SESSION_PATH}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(payload).toString(),
    });
    data = await response.json();
  } catch {
    throw errorHandler(502, "Could not reach the payment provider");
  }

  if (
    !response.ok ||
    data?.status !== "SUCCESS" ||
    !data?.sessionkey ||
    !isHttpUrl(data?.GatewayPageURL)
  ) {
    throw errorHandler(502, "Could not start the payment session");
  }

  return {
    transactionId,
    sessionKey: data.sessionkey,
    gatewayUrl: data.GatewayPageURL,
  };
};

const VALIDATION_PATH = "/validator/api/validationserverAPI.php";

/**
 * Ask SSLCommerz to confirm that a payment is genuine.
 *
 * IPN payloads can be forged, so a success is never trusted directly: the
 * `val_id` is exchanged for the gateway's own transaction record and the
 * caller compares its amount, currency, and transaction id with the order.
 *
 * @returns {Promise<{ status: string, transactionId: string, amount: number, currency: string }>}
 */
export const validateSslCommerzPayment = async ({
  valId,
  config = getSslCommerzConfig(),
  fetchImpl = globalThis.fetch,
} = {}) => {
  if (!valId) {
    throw errorHandler(400, "Payment validation id is required");
  }

  if (typeof fetchImpl !== "function") {
    throw errorHandler(500, "Payment provider is unavailable");
  }

  const query = new URLSearchParams({
    val_id: valId,
    store_id: config.storeId,
    store_passwd: config.storePassword,
    format: "json",
  });

  let response;
  let data;

  try {
    response = await fetchImpl(
      `${config.baseUrl}${VALIDATION_PATH}?${query.toString()}`
    );
    data = await response.json();
  } catch {
    throw errorHandler(502, "Could not verify the payment");
  }

  if (
    !response.ok ||
    !["VALID", "VALIDATED"].includes(data?.status) ||
    !data?.tran_id
  ) {
    throw errorHandler(400, "Payment validation failed");
  }

  return {
    status: data.status,
    transactionId: data.tran_id,
    amount: Number(data.amount),
    currency: data.currency,
  };
};
