import crypto from "node:crypto";
import User from "../models/user.model.js";
import { getEmailConfig, sendPasswordResetEmail } from "./email.service.js";

export const PASSWORD_RESET_TTL_MINUTES = 30;
export const PASSWORD_RESET_TTL_MS =
  PASSWORD_RESET_TTL_MINUTES * 60 * 1000;
export const PASSWORD_RESET_PATH = "/reset-password";

export const hashPasswordResetToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

/**
 * Attach a fresh single-use password-reset token to a user document.
 *
 * Only the hash is stored on the document; the raw token is returned once so
 * the caller can place it in the emailed link. Existing reset tokens are
 * invalidated by overwriting the hash and expiry.
 *
 * @returns {string} raw password-reset token
 */
export const issuePasswordResetToken = (user, now = new Date()) => {
  const token = crypto.randomBytes(32).toString("base64url");

  user.passwordResetTokenHash = hashPasswordResetToken(token);
  user.passwordResetTokenExpiresAt = new Date(
    now.getTime() + PASSWORD_RESET_TTL_MS
  );

  return token;
};

export const buildPasswordResetUrl = (token, appUrl) =>
  `${String(appUrl).replace(/\/+$/, "")}${PASSWORD_RESET_PATH}?token=${encodeURIComponent(token)}`;

/**
 * Atomically consume an unexpired reset token and update the password.
 *
 * Matching the token hash and expiry in the filter makes the token single-use
 * even for concurrent requests. The same write clears all refresh sessions and
 * increments `tokenVersion`, invalidating every existing access token.
 *
 * @returns {Promise<object | null>} updated user, or null when invalid
 */
export const resetPasswordWithToken = async (rawToken, hashedPassword) =>
  User.findOneAndUpdate(
    {
      passwordResetTokenHash: hashPasswordResetToken(rawToken),
      passwordResetTokenExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        password: hashedPassword,
        refreshTokens: [],
      },
      $inc: { tokenVersion: 1 },
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetTokenExpiresAt: 1,
      },
    },
    { returnDocument: "after" }
  );

const logDeliveryFailure = (logger, user) => {
  logger?.warn?.(
    JSON.stringify({
      level: "warn",
      event: "email_delivery_failed",
      type: "password_reset",
      userId: String(user?._id ?? ""),
    })
  );
};

/**
 * Send a password-reset email without letting delivery failures fail the
 * caller. The log entry deliberately omits the token, link, and provider
 * response.
 */
export const sendPasswordReset = async (
  user,
  rawToken,
  { logger = console, config, transportOptions } = {}
) => {
  try {
    const emailConfig = config ?? getEmailConfig();
    const resetUrl = buildPasswordResetUrl(rawToken, emailConfig.appUrl);

    const result = await sendPasswordResetEmail(
      {
        to: user.email,
        name: user.name,
        resetUrl,
        expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
      },
      transportOptions
    );

    return { ok: true, skipped: Boolean(result?.skipped) };
  } catch {
    logDeliveryFailure(logger, user);
    return { ok: false, skipped: false };
  }
};
