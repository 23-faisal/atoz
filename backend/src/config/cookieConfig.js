const SAME_SITE_VALUES = new Set(["strict", "lax", "none"]);

const invalidSameSiteMessage =
  "Invalid COOKIE_SAME_SITE value: use strict, lax, or none";

/**
 * Resolve the `SameSite` attribute for auth cookies from `COOKIE_SAME_SITE`.
 *
 * Defaults to `strict`. Use `none` (with HTTPS, which sets `Secure` in
 * production) when the frontend and API are on different sites, such as
 * separate Render `onrender.com` services.
 *
 * @param {string | undefined} value
 * @returns {"strict" | "lax" | "none"}
 */
export const resolveCookieSameSite = (value = process.env.COOKIE_SAME_SITE) => {
  if (value === undefined || value === null) {
    return "strict";
  }

  if (typeof value !== "string") {
    throw new Error(invalidSameSiteMessage);
  }

  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return "strict";
  }

  if (!SAME_SITE_VALUES.has(normalized)) {
    throw new Error(invalidSameSiteMessage);
  }

  return normalized;
};

/**
 * Validate `COOKIE_SAME_SITE` for server startup.
 *
 * @param {string | undefined} value
 * @returns {"strict" | "lax" | "none"}
 */
export const validateCookieSameSite = (
  value = process.env.COOKIE_SAME_SITE
) => resolveCookieSameSite(value);
