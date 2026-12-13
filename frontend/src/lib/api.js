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
 * @returns {Promise<any>}
 */
export const request = async (
  path,
  { method = "GET", body, query, headers = {}, signal } = {}
) => {
  const url = buildUrl(path, query);

  /** @type {RequestInit} */
  const init = {
    method,
    credentials: "include",
    headers: { Accept: "application/json", ...headers },
    signal,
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

  try {
    response = await fetch(url, init);
  } catch (error) {
    if (error?.name === "AbortError") {
      throw error;
    }

    throw new ApiError("Network request failed", { status: 0, cause: error });
  }

  const payload = await parseBody(response);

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
