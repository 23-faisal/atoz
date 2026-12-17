import crypto from "node:crypto";
import User from "../models/user.model.js";
import { getEmailConfig, sendVerificationEmail } from "./email.service.js";

export const EMAIL_VERIFICATION_TTL_HOURS = 24;
export const EMAIL_VERIFICATION_TTL_MS =
  EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000;
export const EMAIL_VERIFICATION_PATH = "/verify-email";

export const hashVerificationToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

/**
 * Attach a fresh single-use verification token to a user document.
 *
 * Only the hash is stored on the document; the raw token is returned once so
 * the caller can place it in the emailed link.
 *
 * @returns {string} raw verification token
 */
export const issueEmailVerificationToken = (user, now = new Date()) => {
  const token = crypto.randomBytes(32).toString("base64url");

  user.emailVerificationTokenHash = hashVerificationToken(token);
  user.emailVerificationTokenExpiresAt = new Date(
    now.getTime() + EMAIL_VERIFICATION_TTL_MS
  );

  return token;
};

export const buildEmailVerificationUrl = (token, appUrl) =>
  `${String(appUrl).replace(/\/+$/, "")}${EMAIL_VERIFICATION_PATH}?token=${encodeURIComponent(token)}`;

/**
 * Atomically consume an unexpired verification token.
 *
 * Matching on the token hash and expiry in the update filter makes the token
 * single-use even if two verification requests arrive together.
 *
 * @returns {Promise<object | null>} verified user, or null when invalid
 */
export const verifyEmailAddress = async (rawToken) =>
  User.findOneAndUpdate(
    {
      emailVerificationTokenHash: hashVerificationToken(rawToken),
      emailVerificationTokenExpiresAt: { $gt: new Date() },
    },
    {
      $set: { emailVerified: true },
      $unset: {
        emailVerificationTokenHash: 1,
        emailVerificationTokenExpiresAt: 1,
      },
    },
    { returnDocument: "after" }
  );

const logDeliveryFailure = (logger, user) => {
  logger?.warn?.(
    JSON.stringify({
      level: "warn",
      event: "email_delivery_failed",
      type: "email_verification",
      userId: String(user?._id ?? ""),
    })
  );
};

/**
 * Send a verification email without letting delivery failures fail the caller.
 * The log entry deliberately omits the token, link, and provider response.
 */
export const sendEmailVerification = async (
  user,
  rawToken,
  { logger = console, config, transportOptions } = {}
) => {
  try {
    const emailConfig = config ?? getEmailConfig();
    const verificationUrl = buildEmailVerificationUrl(
      rawToken,
      emailConfig.appUrl
    );

    const result = await sendVerificationEmail(
      {
        to: user.email,
        name: user.name,
        verificationUrl,
        expiresInHours: EMAIL_VERIFICATION_TTL_HOURS,
      },
      transportOptions
    );

    return { ok: true, skipped: Boolean(result?.skipped) };
  } catch {
    logDeliveryFailure(logger, user);
    return { ok: false, skipped: false };
  }
};
