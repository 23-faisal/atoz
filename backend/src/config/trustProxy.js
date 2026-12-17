import { isIP } from "node:net";

const TRUST_PROXY_NAMES = new Set(["loopback", "linklocal", "uniquelocal"]);

const isValidTrustProxyEntry = (entry) => {
  if (TRUST_PROXY_NAMES.has(entry)) {
    return true;
  }

  const [address, prefix, ...rest] = entry.split("/");
  if (rest.length > 0) {
    return false;
  }

  const family = isIP(address);
  if (!family) {
    return false;
  }

  if (prefix === undefined) {
    return true;
  }

  if (!/^\d+$/.test(prefix)) {
    return false;
  }

  const maxPrefix = family === 4 ? 32 : 128;
  const value = Number(prefix);

  return value >= 0 && value <= maxPrefix;
};

/**
 * Resolve the Express `trust proxy` setting from `TRUST_PROXY`.
 *
 * Accepts a positive proxy-hop count, or a comma-separated list of trusted
 * proxy names, IP addresses, or CIDR ranges. Permissive values such as `true`
 * or `*` are rejected so clients cannot spoof their IP with a header.
 *
 * @param {string | undefined} value
 * @returns {false | number | string[]}
 */
export const resolveTrustProxy = (value) => {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || raw.toLowerCase() === "false" || raw === "0") {
    return false;
  }

  if (/^\d+$/.test(raw)) {
    const hops = Number(raw);
    return hops > 0 ? hops : false;
  }

  const entries = raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (entries.length === 0 || !entries.every(isValidTrustProxyEntry)) {
    return false;
  }

  return entries;
};

export const trustProxySetting = () => resolveTrustProxy(process.env.TRUST_PROXY);

/**
 * Validate `TRUST_PROXY` for server startup.
 *
 * Unlike `resolveTrustProxy`, which fails safe to `false`, this throws on a
 * non-empty value that is permissive or malformed so a misconfigured
 * deployment stops before accepting requests.
 *
 * @param {string | undefined} value
 * @returns {false | number | string[]}
 */
export const validateTrustProxy = (value) => {
  if (value === undefined || value === null) {
    return false;
  }

  if (typeof value !== "string") {
    throw new Error(
      "Invalid TRUST_PROXY value: use a positive hop count or trusted proxy names, IPs, or CIDR ranges"
    );
  }

  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "false" || raw === "0") {
    return false;
  }

  const resolved = resolveTrustProxy(raw);
  if (resolved === false) {
    throw new Error(
      "Invalid TRUST_PROXY value: use a positive hop count or trusted proxy names, IPs, or CIDR ranges"
    );
  }

  return resolved;
};
