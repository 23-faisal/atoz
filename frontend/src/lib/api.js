/**
 * Central HTTP client for the AtoZ backend.
 *
 * Every request:
 * - resolves against `VITE_API_URL` (falling back to the local dev API),
 * - sends cookies so the `httpOnly` auth cookie works,
 * - normalizes failures into an `ApiError`.
 *
 * Components must never call `fetch` directly; they use `api` or a domain
 * module built on top of it.
 */

const DEFAULT_BASE_URL = "http://localhost:3000/api";
const DEFAULT_TIMEOUT_MS = 15000;

/**
 * Error thrown for every failed request (network, HTTP, or malformed body).
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {object} [options]
   * @param {number} [options.status] HTTP status, or 0 for network failures.
   * @param {Array<{ field: string, message: string }>} [options.details]
   * @param {unknown} [options.data] Raw parsed response body.
   * @param {unknown} [options.cause]
   */
  constructor(message, { status = 0, details, data, cause } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    this.data = data;
    this.cause = cause;
  }
}

/**
 * Read the configured API base URL, without a trailing slash.
 *
 * @returns {string}
 */
export const getBaseUrl = () => {
  const configured =
    typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env.VITE_API_URL
      : undefined;

  return (configured || DEFAULT_BASE_URL).replace(/\/+$/, "");
};

/**
 * Read the configured request timeout in milliseconds.
 *
 * `VITE_API_TIMEOUT_MS` can tune it per environment; the fallback keeps a
 * stalled connection from leaving the UI pending indefinitely.
 *
 * @returns {number}
 */
export const getTimeoutMs = () => {
  const configured =
    typeof import.meta !== "undefined" && import.meta.env
      ? Number(import.meta.env.VITE_API_TIMEOUT_MS)
      : NaN;

  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_TIMEOUT_MS;
};

/**
 * Build a full request URL from a path and optional query parameters.
 *
 * @param {string} path
 * @param {Record<string, unknown>} [query]
 * @returns {string}
 */
export const buildUrl = (path, query) => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  let url = `${getBaseUrl()}${normalizedPath}`;

  if (query) {
    const params = new URLSearchParams();

    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") {
        return;
      }

      if (Array.isArray(value)) {
        value.forEach((item) => params.append(key, String(item)));
        return;
      }

      params.append(key, String(value));
    });

    const serialized = params.toString();
    if (serialized) {
      url += `?${serialized}`;
    }
  }

  return url;
};

// These endpoints answer 401 for invalid credentials or an expired refresh
// cookie; retrying them through the refresh flow would loop or mask the error.
const AUTH_PATHS = new Set([
  "users/login",
  "users/register",
  "users/refresh",
  "users/logout",
]);

const normalizePath = (path) => path.replace(/^\/+/, "");

let refreshPromise = null;
let sessionExpiredHandler = () => {};

/**
 * Register a callback for a session that cannot be renewed.
 *
 * The auth store uses this to clear the local user, which lets the route
 * guards redirect to the login page without every caller handling it.
 *
 * @param {() => void} handler
 * @returns {() => void} The previous handler, for tests.
 */
export const setSessionExpiredHandler = (handler) => {
  const previous = sessionExpiredHandler;
  sessionExpiredHandler = typeof handler === "function" ? handler : () => {};

  return previous;
};

const parseBody = async (response) => {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  const text = await response.text();
  return text === "" ? null : text;
};

/**
 * Perform a request and return the parsed response body.
 *
 * @param {string} path
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {unknown} [options.body]
 * @param {Record<string, unknown>} [options.query]
 * @param {Record<string, string>} [options.headers]
 * @param {AbortSignal} [options.signal]
 * @param {number} [options.timeoutMs] Overrides `VITE_API_TIMEOUT_MS`.
 * @returns {Promise<any>}
 */
const performRequest = async (
  path,
  { method = "GET", body, query, headers = {}, signal, timeoutMs } = {}
) => {
  const url = buildUrl(path, query);
  const controller = new AbortController();
  const effectiveTimeout = timeoutMs === undefined ? getTimeoutMs() : timeoutMs;
  let timedOut = false;
  let timeoutId;

  const abortFromCaller = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", abortFromCaller, { once: true });
    }
  }

  if (Number.isFinite(effectiveTimeout) && effectiveTimeout > 0) {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, effectiveTimeout);
  }

  /** @type {RequestInit} */
  const init = {
    method,
    credentials: "include",
    headers: { Accept: "application/json", ...headers },
    signal: controller.signal,
  };

  if (body !== undefined) {
    if (body instanceof FormData) {
      // Let the browser set the multipart boundary.
      init.body = body;
      delete init.headers["Content-Type"];
    } else {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
  }

  let response;
  let payload;

  try {
    response = await fetch(url, init);
    payload = await parseBody(response);
  } catch (error) {
    const callerAborted = Boolean(signal?.aborted);

    if (error?.name === "AbortError") {
      if (!callerAborted && timedOut) {
        throw new ApiError("Request timed out", { status: 0, cause: error });
      }

      throw error;
    }

    throw new ApiError("Network request failed", { status: 0, cause: error });
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }

    signal?.removeEventListener("abort", abortFromCaller);
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && payload.message
        ? payload.message
        : `Request failed with status ${response.status}`;

    throw new ApiError(message, {
      status: response.status,
      details:
        payload && typeof payload === "object" ? payload.details : undefined,
      data: payload,
    });
  }

  return payload;
};

const notifySessionExpired = () => {
  try {
    sessionExpiredHandler();
  } catch {
    // Clearing the client session is best effort; the caller still gets 401.
  }
};

/**
 * Renew the cookie session. Concurrent 401s share one refresh request so the
 * rotating refresh token is never consumed twice.
 *
 * @returns {Promise<boolean>} Whether the session was renewed.
 */
const refreshSession = () => {
  if (!refreshPromise) {
    refreshPromise = performRequest("/users/refresh", { method: "POST" })
      .then(() => true)
      .catch(() => {
        notifySessionExpired();
        return false;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

/**
 * Perform a request, renewing an expired cookie session once.
 *
 * A `401` from an authenticated call triggers one refresh and a single retry.
 * The retry never refreshes again, so a failed renewal cannot loop. When the
 * renewal fails, the registered session-expired handler clears the local user
 * and the original `401` is returned to the caller.
 *
 * @param {string} path
 * @param {object} [options]
 * @returns {Promise<any>}
 */
export const request = async (path, options) => {
  try {
    return await performRequest(path, options);
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.status !== 401 ||
      AUTH_PATHS.has(normalizePath(path))
    ) {
      throw error;
    }

    const refreshed = await refreshSession();

    if (!refreshed) {
      throw error;
    }

    try {
      return await performRequest(path, options);
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) {
        notifySessionExpired();
      }

      throw retryError;
    }
  }
};

/**
 * Convenience HTTP verb helpers.
 */
export const api = {
  get: (path, options) => request(path, { ...options, method: "GET" }),
  post: (path, body, options) =>
    request(path, { ...options, method: "POST", body }),
  put: (path, body, options) =>
    request(path, { ...options, method: "PUT", body }),
  patch: (path, body, options) =>
    request(path, { ...options, method: "PATCH", body }),
  delete: (path, options) => request(path, { ...options, method: "DELETE" }),
};

export default api;
