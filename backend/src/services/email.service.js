import { loadEmailConfig, RESEND_API_URL, isValidEmailAddress } from "../config/email.js";
import errorHandler from "../utils/errorHandler.js";
import {
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  buildPasswordResetEmail,
  buildVerificationEmail,
} from "./emailTemplates.js";

const EMAIL_REQUEST_TIMEOUT_MS = 10000;

/**
 * Resolve the validated Resend configuration for the current environment.
 */
export const getEmailConfig = (env = process.env) => loadEmailConfig(env);

const normalizeRecipients = (to) => {
  const recipients = (Array.isArray(to) ? to : [to])
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean);

  if (!recipients.length) {
    throw errorHandler(400, "Email recipient is required");
  }

  if (!recipients.every((value) => isValidEmailAddress(value))) {
    throw errorHandler(400, "Email recipient is invalid");
  }

  return recipients;
};

const validateSubject = (subject) => {
  if (
    typeof subject !== "string" ||
    !subject.trim() ||
    /[\r\n]/.test(subject)
  ) {
    throw errorHandler(400, "Email subject is required");
  }

  return subject.trim();
};

const logSkipped = (logger) => {
  logger?.warn?.(
    JSON.stringify({
      level: "warn",
      event: "email_skipped",
      reason: "email_not_configured",
    })
  );
};

/**
 * Send one transactional email through Resend.
 *
 * `fetchImpl` and `config` are injectable so tests never hit the network.
 * When email delivery is not configured outside production, the message is
 * skipped and a secret-free warning is logged; production startup rejects a
 * missing configuration before accepting requests.
 *
 * @returns {Promise<{ id: string | null, skipped: boolean }>}
 */
export const sendEmail = async (
  { to, subject, html, text, replyTo, tags } = {},
  { config = getEmailConfig(), fetchImpl = globalThis.fetch, logger = console, signal } = {}
) => {
  if (!config?.enabled) {
    logSkipped(logger);
    return { id: null, skipped: true };
  }

  const recipients = normalizeRecipients(to);
  const cleanSubject = validateSubject(subject);
  const htmlBody = typeof html === "string" ? html : "";
  const textBody = typeof text === "string" ? text : "";

  if (!htmlBody.trim() && !textBody.trim()) {
    throw errorHandler(400, "Email content is required");
  }

  const replyToAddress = replyTo ?? config.replyTo;

  if (replyToAddress && !isValidEmailAddress(replyToAddress)) {
    throw errorHandler(400, "Email reply-to address is invalid");
  }

  if (typeof fetchImpl !== "function") {
    throw errorHandler(500, "Email provider is unavailable");
  }

  const payload = {
    from: config.from,
    to: recipients,
    subject: cleanSubject,
    ...(htmlBody ? { html: htmlBody } : {}),
    ...(textBody ? { text: textBody } : {}),
    ...(replyToAddress ? { reply_to: replyToAddress } : {}),
    ...(Array.isArray(tags) && tags.length ? { tags } : {}),
  };

  let response;
  let data;

  try {
    response = await fetchImpl(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: signal ?? AbortSignal.timeout(EMAIL_REQUEST_TIMEOUT_MS),
    });
    data = await response.json().catch(() => null);
  } catch {
    throw errorHandler(502, "Could not send email");
  }

  if (!response.ok || !data?.id) {
    throw errorHandler(502, "Could not send email");
  }

  return { id: data.id, skipped: false };
};

const templateTags = (type) => [{ name: "type", value: type }];

export const sendVerificationEmail = async (
  { to, name, verificationUrl, expiresInHours, ...options } = {},
  transportOptions
) =>
  sendEmail(
    {
      to,
      ...buildVerificationEmail({ name, verificationUrl, expiresInHours }),
      tags: templateTags("email_verification"),
      ...options,
    },
    transportOptions
  );

export const sendPasswordResetEmail = async (
  { to, name, resetUrl, expiresInMinutes, ...options } = {},
  transportOptions
) =>
  sendEmail(
    {
      to,
      ...buildPasswordResetEmail({ name, resetUrl, expiresInMinutes }),
      tags: templateTags("password_reset"),
      ...options,
    },
    transportOptions
  );

export const sendOrderConfirmationEmail = async (
  { to, name, order, orderUrl, ...options } = {},
  transportOptions
) =>
  sendEmail(
    {
      to,
      ...buildOrderConfirmationEmail({ name, order, orderUrl }),
      tags: templateTags("order_confirmation"),
      ...options,
    },
    transportOptions
  );

export const sendOrderStatusEmail = async (
  { to, name, order, status, orderUrl, ...options } = {},
  transportOptions
) =>
  sendEmail(
    {
      to,
      ...buildOrderStatusEmail({ name, order, status, orderUrl }),
      tags: templateTags("order_status"),
      ...options,
    },
    transportOptions
  );
