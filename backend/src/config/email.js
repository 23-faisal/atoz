export const RESEND_API_URL = "https://api.resend.com/emails";
export const DEFAULT_APP_URL = "http://localhost:5173";

const PLACEHOLDER_API_KEYS = new Set([
  "re_your_api_key",
  "your-resend-api-key",
  "replace-with-your-resend-api-key",
]);

const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARACTER_PATTERN = /[\r\n]/;

const stringFromEnv = (value) =>
  typeof value === "string" ? value.trim() : "";

/**
 * Basic single-mailbox validation. Rejects line breaks so a value cannot
 * inject extra SMTP/API headers.
 */
export const isValidEmailAddress = (value) =>
  typeof value === "string" &&
  !CONTROL_CHARACTER_PATTERN.test(value) &&
  EMAIL_ADDRESS_PATTERN.test(value.trim());

/**
 * Validate a `From` value in either `user@example.com` or
 * `AtoZ <no-reply@example.com>` form.
 */
export const isValidFromAddress = (value) => {
  if (typeof value !== "string") {
    return false;
  }

  const trimmed = value.trim();

  if (!trimmed || CONTROL_CHARACTER_PATTERN.test(trimmed)) {
    return false;
  }

  const bracketed = trimmed.match(/^(.+?)\s*<([^<>]+)>$/);

  if (bracketed) {
    const displayName = bracketed[1].trim();
    const address = bracketed[2].trim();

    return Boolean(displayName) && isValidEmailAddress(address);
  }

  return isValidEmailAddress(trimmed);
};

const isProduction = (nodeEnv) =>
  typeof nodeEnv === "string" &&
  nodeEnv.trim().toLowerCase() === "production";

/**
 * Resolve the first public frontend origin for links embedded in emails.
 * `CLIENT_URL` can be a comma-separated CORS allowlist.
 */
export const resolveAppUrl = (env = process.env) => {
  const raw =
    stringFromEnv(env.CLIENT_URL) || stringFromEnv(env.RENDER_EXTERNAL_URL);
  const first = raw.split(",").map((origin) => origin.trim()).find(Boolean);

  if (!first) {
    return DEFAULT_APP_URL;
  }

  let parsed;

  try {
    parsed = new URL(first);
  } catch {
    throw new Error("CLIENT_URL must be a valid http(s) URL for email links");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("CLIENT_URL must be a valid http(s) URL for email links");
  }

  return first.replace(/\/+$/, "");
};

/**
 * Parse Resend (transactional email) settings.
 *
 * Delivery is optional outside production so local development and tests can
 * run without an API key; the email service logs a skipped event instead of
 * sending. If any email setting is present, the API key and sender must be
 * configured together and validated.
 *
 * @param {Record<string, string | undefined>} [env]
 */
export const loadEmailConfig = (env = process.env) => {
  const apiKey = stringFromEnv(env.RESEND_API_KEY);
  const from = stringFromEnv(env.EMAIL_FROM);
  const replyTo = stringFromEnv(env.EMAIL_REPLY_TO);
  const appUrl = resolveAppUrl(env);

  if (!apiKey && (from || replyTo)) {
    throw new Error(
      "RESEND_API_KEY is required when email settings are configured"
    );
  }

  if (apiKey && !from) {
    throw new Error("EMAIL_FROM is required when RESEND_API_KEY is set");
  }

  if (!apiKey && !from) {
    return { enabled: false, appUrl };
  }

  if (!isValidFromAddress(from)) {
    throw new Error(
      "EMAIL_FROM must be a valid email address or 'Name <email>' value"
    );
  }

  if (replyTo && !isValidEmailAddress(replyTo)) {
    throw new Error("EMAIL_REPLY_TO must be a valid email address");
  }

  return {
    enabled: true,
    apiKey,
    from,
    replyTo: replyTo || undefined,
    appUrl,
  };
};

/**
 * Validate email configuration for server startup.
 *
 * Production must have working transactional email; other environments may
 * leave it disabled.
 */
export const validateEmailConfig = (env = process.env) => {
  const config = loadEmailConfig(env);

  if (isProduction(env.NODE_ENV)) {
    if (!config.enabled) {
      throw new Error(
        "RESEND_API_KEY and EMAIL_FROM are required in production"
      );
    }

    if (PLACEHOLDER_API_KEYS.has(config.apiKey.toLowerCase())) {
      throw new Error(
        "RESEND_API_KEY must be replaced with a real Resend API key in production"
      );
    }
  }

  return config;
};
