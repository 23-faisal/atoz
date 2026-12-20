/**
 * Structured, secret-free logging helpers.
 *
 * Only request metadata is written. Bodies, query strings, headers, and cookies
 * stay out of logs so passwords, tokens, and guest identifiers never leak.
 */

/** Strip the query string, which may contain sensitive values. */
export const sanitizePath = (url = "") => String(url).split("?")[0];

export const logRequest = ({
  requestId,
  method,
  path,
  status,
  durationMs,
}) => {
  console.log(
    JSON.stringify({
      level: "info",
      requestId,
      method,
      path: sanitizePath(path),
      status,
      durationMs,
    })
  );
};

/**
 * Log one unexpected failure for server-side diagnosis.
 *
 * The stack stays in the server log; clients still receive the generic error
 * produced by the error middleware.
 */
export const logServerError = (
  error,
  { requestId, method, path, status }
) => {
  console.error(
    JSON.stringify({
      level: "error",
      requestId,
      method,
      path: sanitizePath(path),
      status,
      name: error?.name ?? "Error",
      message: error?.message ?? "Unknown error",
      stack: error?.stack,
    })
  );
};
