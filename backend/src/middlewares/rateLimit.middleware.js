import { rateLimit } from "express-rate-limit";

const positiveIntFromEnv = (name, fallback) => {
  const value = Number(process.env[name]);

  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const createRateLimiter = ({ windowMs, limit, message }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        success: false,
        message,
      }),
  });

/**
 * Slows down credential stuffing and brute-force attempts against the auth
 * endpoints. Limits can be overridden with environment variables.
 */
export const authRateLimiter = createRateLimiter({
  windowMs: positiveIntFromEnv(
    "AUTH_RATE_LIMIT_WINDOW_MS",
    15 * 60 * 1000
  ),
  limit: positiveIntFromEnv("AUTH_RATE_LIMIT_MAX", 20),
  message: "Too many authentication attempts. Please try again later.",
});

/**
 * Protects cart writes and reads from abuse. The default is generous enough
 * for normal browsing but still caps automated flooding.
 */
export const cartRateLimiter = createRateLimiter({
  windowMs: positiveIntFromEnv("CART_RATE_LIMIT_WINDOW_MS", 60 * 1000),
  limit: positiveIntFromEnv("CART_RATE_LIMIT_MAX", 120),
  message: "Too many cart requests. Please try again later.",
});

/**
 * Broad per-IP cap for every API route not covered by a stricter limiter.
 * Mounted after `/api/health` so liveness/readiness probes are never limited.
 */
export const apiRateLimiter = createRateLimiter({
  windowMs: positiveIntFromEnv("API_RATE_LIMIT_WINDOW_MS", 60 * 1000),
  limit: positiveIntFromEnv("API_RATE_LIMIT_MAX", 300),
  message: "Too many API requests. Please try again later.",
});
