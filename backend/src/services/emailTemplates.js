const APP_NAME = "AtoZ";

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const assertHttpUrl = (value, label) => {
  let url;

  try {
    url = new URL(String(value));
  } catch {
    throw new Error(`${label} must be a valid URL`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`${label} must be a valid URL`);
  }

  return url.toString();
};

const greetingName = (name) =>
  typeof name === "string" && name.trim() ? name.trim() : "there";

const formatMoney = (value) => `BDT ${Number(value || 0).toFixed(2)}`;

const buttonHtml = (url, label) =>
  `<p style="margin: 24px 0;"><a href="${escapeHtml(url)}" style="background:#111827;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block;">${escapeHtml(label)}</a></p>`;

const layout = ({ heading, contentHtml }) => `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;color:#111827;font-family:Arial,sans-serif;line-height:1.5;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;padding:32px;border-radius:8px;">
      <h1 style="font-size:22px;margin-top:0;">${escapeHtml(heading)}</h1>
      ${contentHtml}
      <p style="margin-bottom:0;color:#6b7280;font-size:13px;">${APP_NAME}</p>
    </div>
  </body>
</html>`;

const ORDER_STATUS_LABELS = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const orderDetails = (order) => {
  if (!order || typeof order !== "object") {
    throw new Error("order is required");
  }

  const orderId = String(order._id ?? order.id ?? "").trim();

  if (!orderId) {
    throw new Error("order is required");
  }

  const items = Array.isArray(order.items) ? order.items : [];

  return { orderId, items };
};

const orderSummaryLines = (items) =>
  items.map((item) => {
    const quantity = Number(item?.quantity || 0);
    const price = Number(item?.price || 0);
    const name = item?.name || "Item";

    return {
      plain: `${quantity} x ${name} - ${formatMoney(price * quantity)}`,
      html: `${quantity} &times; ${escapeHtml(name)} &mdash; ${formatMoney(price * quantity)}`,
    };
  });

/**
 * Render the email sent after registration to confirm ownership of an address.
 */
export const buildVerificationEmail = ({
  name,
  verificationUrl,
  expiresInHours = 24,
} = {}) => {
  const url = assertHttpUrl(verificationUrl, "verificationUrl");
  const greeting = greetingName(name);
  const hours = Number(expiresInHours) > 0 ? Number(expiresInHours) : 24;

  return {
    subject: "Verify your AtoZ email address",
    html: layout({
      heading: "Verify your email address",
      contentHtml: `
        <p>Hi ${escapeHtml(greeting)},</p>
        <p>Please confirm your email address for ${APP_NAME} by clicking the button below.</p>
        ${buttonHtml(url, "Verify email address")}
        <p>Or paste this link into your browser:<br><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>
        <p>This link expires in ${hours} hour${hours === 1 ? "" : "s"}. If you did not create an account, you can ignore this email.</p>
      `,
    }),
    text: `Hi ${greeting},

Please confirm your email address for ${APP_NAME} by visiting:
${url}

This link expires in ${hours} hour${hours === 1 ? "" : "s"}. If you did not create an account, you can ignore this email.

${APP_NAME}`,
  };
};

/**
 * Render the password-reset email. The raw reset token belongs only in the
 * URL; callers should never log or store it unhashed.
 */
export const buildPasswordResetEmail = ({
  name,
  resetUrl,
  expiresInMinutes = 30,
} = {}) => {
  const url = assertHttpUrl(resetUrl, "resetUrl");
  const greeting = greetingName(name);
  const minutes =
    Number(expiresInMinutes) > 0 ? Number(expiresInMinutes) : 30;

  return {
    subject: "Reset your AtoZ password",
    html: layout({
      heading: "Reset your password",
      contentHtml: `
        <p>Hi ${escapeHtml(greeting)},</p>
        <p>We received a request to reset your ${APP_NAME} password. Click the button below to choose a new one.</p>
        ${buttonHtml(url, "Reset password")}
        <p>Or paste this link into your browser:<br><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>
        <p>This link expires in ${minutes} minute${minutes === 1 ? "" : "s"}. If you did not request a password reset, you can ignore this email and your password will not change.</p>
      `,
    }),
    text: `Hi ${greeting},

We received a request to reset your ${APP_NAME} password. Visit the link below to choose a new one:
${url}

This link expires in ${minutes} minute${minutes === 1 ? "" : "s"}. If you did not request a password reset, you can ignore this email and your password will not change.

${APP_NAME}`,
  };
};

/**
 * Render an order-confirmation email with the server-priced order summary.
 */
export const buildOrderConfirmationEmail = ({ name, order, orderUrl } = {}) => {
  const greeting = greetingName(name);
  const url = assertHttpUrl(orderUrl, "orderUrl");
  const { orderId, items } = orderDetails(order);
  const summary = orderSummaryLines(items);
  const total = formatMoney(order.totalPrice);

  const itemHtml = summary.length
    ? `<ul>${summary.map((line) => `<li>${line.html}</li>`).join("")}</ul>`
    : "<p>No items listed.</p>";
  const itemText = summary.length
    ? summary.map((line) => line.plain).join("\n")
    : "No items listed.";

  return {
    subject: `Your AtoZ order #${orderId} is confirmed`,
    html: layout({
      heading: `Order #${escapeHtml(orderId)} confirmed`,
      contentHtml: `
        <p>Hi ${escapeHtml(greeting)},</p>
        <p>Thank you for your order. We have received order <strong>#${escapeHtml(orderId)}</strong>.</p>
        ${itemHtml}
        <p><strong>Total: ${total}</strong></p>
        ${buttonHtml(url, "View your order")}
      `,
    }),
    text: `Hi ${greeting},

Thank you for your order. We have received order #${orderId}.

${itemText}

Total: ${total}

View your order: ${url}

${APP_NAME}`,
  };
};

/**
 * Render an order-status update email for one of the supported order states.
 */
export const buildOrderStatusEmail = ({
  name,
  order,
  status,
  orderUrl,
} = {}) => {
  const greeting = greetingName(name);
  const url = assertHttpUrl(orderUrl, "orderUrl");
  const { orderId } = orderDetails(order);
  const normalizedStatus = String(status ?? order?.status ?? "").toLowerCase();
  const label = ORDER_STATUS_LABELS[normalizedStatus];

  if (!label) {
    throw new Error("Unsupported order status");
  }

  return {
    subject: `AtoZ order #${orderId} update: ${label}`,
    html: layout({
      heading: `Order #${escapeHtml(orderId)} update`,
      contentHtml: `
        <p>Hi ${escapeHtml(greeting)},</p>
        <p>Your order <strong>#${escapeHtml(orderId)}</strong> is now <strong>${escapeHtml(label.toLowerCase())}</strong>.</p>
        ${buttonHtml(url, "View your order")}
      `,
    }),
    text: `Hi ${greeting},

Your order #${orderId} is now ${label.toLowerCase()}.

View your order: ${url}

${APP_NAME}`,
  };
};

export { escapeHtml };
