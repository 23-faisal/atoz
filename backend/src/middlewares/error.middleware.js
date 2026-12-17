import { logServerError } from "../utils/logger.js";

const BODY_PARSER_ERRORS = {
  "entity.parse.failed": { statusCode: 400, message: "Malformed JSON body" },
  "entity.too.large": { statusCode: 413, message: "Request body too large" },
};

/**
 * Final error handler.
 *
 * Unexpected failures are logged once with the request id and metadata, then
 * the client receives the status/message produced by `normalizeError` (or the
 * raw status for middleware errors). Body-parser client errors get generic
 * messages so parser internals never reach the response. Stacks are only
 * returned outside production.
 */
const errorMiddleware = (err, req, res, _next) => {
  const bodyParserError = BODY_PARSER_ERRORS[err?.type];

  if (bodyParserError) {
    return res.status(bodyParserError.statusCode).json({
      success: false,
      message: bodyParserError.message,
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || "Internal Server Error";

  if (statusCode >= 500) {
    logServerError(err, {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl || req.url,
      status: statusCode,
    });
  }

  const payload = {
    success: false,
    message,
  };

  if (err.details) {
    payload.details = err.details;
  }

  payload.stack = process.env.NODE_ENV === "production" ? null : err.stack;

  return res.status(statusCode).json(payload);
};

export default errorMiddleware;
