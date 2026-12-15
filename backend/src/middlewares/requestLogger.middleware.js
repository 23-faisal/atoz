import { logRequest } from "../utils/logger.js";

const isLoggingEnabled = () => {
  if (process.env.LOG_REQUESTS === "true") {
    return true;
  }

  if (process.env.LOG_REQUESTS === "false") {
    return false;
  }

  return process.env.NODE_ENV !== "test";
};

/**
 * Logs one structured line per completed request.
 *
 * Only the request id, method, path (without query string), status, and
 * duration are recorded. Bodies, query strings, headers, and cookies are
 * deliberately omitted so passwords, tokens, and guest identifiers never
 * reach logs.
 */
const requestLogger = (req, res, next) => {
  if (!isLoggingEnabled()) {
    return next();
  }

  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    logRequest({
      requestId: req.id,
      method: req.method,
      path: req.originalUrl || req.url,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    });
  });

  return next();
};

export default requestLogger;
