const PLACEHOLDER_JWT_SECRETS = new Set(["replace-with-a-long-random-secret"]);
const PRODUCTION_MIN_LENGTH = 32;

/**
 * Validate `JWT_SECRET` for server startup.
 *
 * Every environment needs a non-empty secret. Production additionally
 * requires a random secret of at least 32 characters and rejects the example
 * placeholder value so an unconfigured deployment cannot start.
 *
 * @param {string | undefined} value
 * @param {string | undefined} nodeEnv
 * @returns {void}
 */
export const validateJwtSecret = (
  value,
  nodeEnv = process.env.NODE_ENV
) => {
  const raw = typeof value === "string" ? value.trim() : "";

  if (!raw) {
    throw new Error("JWT_SECRET is required");
  }

  const isProduction =
    typeof nodeEnv === "string" &&
    nodeEnv.trim().toLowerCase() === "production";

  if (
    isProduction &&
    (raw.length < PRODUCTION_MIN_LENGTH || PLACEHOLDER_JWT_SECRETS.has(raw))
  ) {
    throw new Error(
      `JWT_SECRET must be a random secret of at least ${PRODUCTION_MIN_LENGTH} characters in production`
    );
  }
};
