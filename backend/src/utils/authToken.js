/**
 * Read the bearer/cookie token from a request.
 *
 * Supports the `httpOnly` cookie set by login and an
 * `Authorization: Bearer <token>` header, for API clients.
 */
export const getAuthToken = (req) => {
  const cookieToken = req.cookies?.token;
  const authHeader = req.headers.authorization;

  if (cookieToken) {
    return cookieToken;
  }

  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length).trim();
  }

  return null;
};

export default getAuthToken;
