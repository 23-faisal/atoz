import path from "node:path";
import { pathToFileURL } from "node:url";

export const DEFAULT_API_URL = "http://localhost:3000/api";
const DEFAULT_TIMEOUT_MS = 10000;

const normalizeApiUrl = (apiUrl) => {
  const raw = typeof apiUrl === "string" ? apiUrl.trim() : "";
  if (!raw) {
    throw new Error("Invalid SMOKE_API_URL: provide a URL such as http://localhost:3000/api");
  }

  const withoutTrailingSlash = raw.replace(/\/+$/, "");
  let parsed;
  try {
    parsed = new URL(withoutTrailingSlash);
  } catch {
    throw new Error(`Invalid SMOKE_API_URL: ${raw}`);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(`Invalid SMOKE_API_URL: ${raw} must use http or https`);
  }

  return withoutTrailingSlash;
};

/**
 * Resolve the API base URL for smoke checks and the Render health-ping cron.
 *
 * Precedence: explicit SMOKE_API_URL, then BACKEND_HOSTNAME (converted to
 * `https://<hostname>/api`), then the local default.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export const resolveApiUrl = (env = process.env) => {
  const smokeApiUrl =
    typeof env.SMOKE_API_URL === "string" ? env.SMOKE_API_URL.trim() : "";
  if (smokeApiUrl) {
    return normalizeApiUrl(smokeApiUrl);
  }

  const backendHostname =
    typeof env.BACKEND_HOSTNAME === "string" ? env.BACKEND_HOSTNAME.trim() : "";
  if (backendHostname) {
    const hostname = backendHostname
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "");

    if (!hostname || /[\s/?#]/.test(hostname)) {
      throw new Error(`Invalid BACKEND_HOSTNAME: ${backendHostname}`);
    }

    return normalizeApiUrl(`https://${hostname}/api`);
  }

  return normalizeApiUrl(DEFAULT_API_URL);
};

export const healthUrl = (apiUrl = resolveApiUrl()) =>
  `${normalizeApiUrl(apiUrl)}/health`;

/**
 * Check the backend health probe.
 *
 * @param {object} [options]
 * @param {string} [options.apiUrl] API base URL, including `/api`
 * @param {typeof fetch} [options.fetchImpl]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<{ url: string, status: number, body: object }>}
 */
export const checkHealth = async ({
  apiUrl = resolveApiUrl(),
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) => {
  const url = healthUrl(apiUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchImpl(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(`Smoke check timed out after ${timeoutMs}ms: ${url}`, {
        cause: error,
      });
    }

    throw new Error(
      `Smoke check could not reach ${url}: ${error?.message || "network error"}`,
      { cause: error }
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status !== 200) {
    throw new Error(
      `Smoke check failed: GET ${url} returned HTTP ${response.status} (expected 200)`
    );
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Smoke check failed: ${url} did not return valid JSON`);
  }

  if (body?.status !== "ok" || body?.database !== "connected") {
    throw new Error(`Smoke check failed: unexpected health payload from ${url}`);
  }

  return { url, status: response.status, body };
};

const runCli = async () => {
  try {
    const result = await checkHealth();
    console.log(
      `Smoke check passed: ${result.url} is healthy (HTTP ${result.status})`
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
};

const isMain =
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  runCli();
}
