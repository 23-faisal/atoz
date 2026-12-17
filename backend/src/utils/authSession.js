import crypto from "node:crypto";
import jwt from "jsonwebtoken";

/**
 * Access-token and refresh-session helpers.
 *
 * Access tokens are short-lived JWTs carried by the `token` cookie (or by an
 * `Authorization: Bearer` header). Refresh tokens are opaque random strings
 * stored only as SHA-256 hashes on the user document, so a database leak does
 * not hand out usable sessions.
 */

export const ACCESS_TOKEN_TTL = "36h";
export const JWT_ALGORITHM = "HS256";
export const REFRESH_COOKIE_NAME = "refreshToken";
export const ACCESS_COOKIE_NAME = "token";
export const REFRESH_COOKIE_PATH = "/api/users";

const DEFAULT_REFRESH_TTL_DAYS = 30;
const MAX_REFRESH_SESSIONS = 10;

const refreshTtlDays = () => {
  const value = Number(process.env.REFRESH_TOKEN_TTL_DAYS);

  return Number.isFinite(value) && value > 0 ? value : DEFAULT_REFRESH_TTL_DAYS;
};

export const refreshTtlMs = () =>
  refreshTtlDays() * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
});

export const signAccessToken = (user) =>
  jwt.sign(
    {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: ACCESS_TOKEN_TTL,
    }
  );

export const hashRefreshToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const generateRefreshToken = () => crypto.randomBytes(48).toString("base64url");

/**
 * Create a new refresh session for `user`, pruning expired ones and keeping
 * only the most recent `MAX_REFRESH_SESSIONS`.
 *
 * @returns {{ token: string, expiresAt: Date }} The raw token is returned to
 * the caller once and is never stored.
 */
export const createRefreshSession = (user) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + refreshTtlMs());
  const token = generateRefreshToken();

  user.refreshTokens = (user.refreshTokens ?? []).filter(
    (session) => session.expiresAt > now
  );
  user.refreshTokens.push({
    tokenHash: hashRefreshToken(token),
    createdAt: now,
    expiresAt,
  });

  if (user.refreshTokens.length > MAX_REFRESH_SESSIONS) {
    user.refreshTokens = user.refreshTokens.slice(-MAX_REFRESH_SESSIONS);
  }

  return { token, expiresAt };
};

/**
 * Remove the presented refresh session. The old token can never be reused,
 * even if the caller loses the replacement.
 *
 * @returns {{ ok: true, token: string, expiresAt: Date } |
 *   { ok: false, reason: "unknown" | "expired" }}
 */
export const rotateRefreshSession = (user, rawToken) => {
  const tokenHash = hashRefreshToken(rawToken);
  const sessions = user.refreshTokens ?? [];
  const session = sessions.find((entry) => entry.tokenHash === tokenHash);

  if (!session) {
    return { ok: false, reason: "unknown" };
  }

  user.refreshTokens = sessions.filter(
    (entry) => entry.tokenHash !== tokenHash
  );

  if (session.expiresAt <= new Date()) {
    return { ok: false, reason: "expired" };
  }

  const created = createRefreshSession(user);

  return { ok: true, ...created };
};

export const revokeRefreshSession = (user, rawToken) => {
  const tokenHash = hashRefreshToken(rawToken);

  user.refreshTokens = (user.refreshTokens ?? []).filter(
    (session) => session.tokenHash !== tokenHash
  );
};

export const setAuthCookies = (
  res,
  { accessToken, refreshToken, refreshExpiresAt }
) => {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, cookieOptions());
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...cookieOptions(),
    path: REFRESH_COOKIE_PATH,
    expires: refreshExpiresAt,
  });
};

export const clearAuthCookies = (res) => {
  res.clearCookie(ACCESS_COOKIE_NAME, cookieOptions());
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...cookieOptions(),
    path: REFRESH_COOKIE_PATH,
  });
};

export const getRefreshToken = (req) =>
  req.cookies?.[REFRESH_COOKIE_NAME] ?? null;

export default {
  ACCESS_TOKEN_TTL,
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  refreshTtlMs,
  signAccessToken,
  hashRefreshToken,
  createRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
  setAuthCookies,
  clearAuthCookies,
  getRefreshToken,
};
