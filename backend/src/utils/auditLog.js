import { sanitizePath } from "./logger.js";

/**
 * Methods that change state and therefore belong in the admin audit trail.
 */
export const AUDITED_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Write one structured audit line for an administrative change.
 *
 * Only the admin id, request id, method, path (sans query string), and status
 * are recorded. Bodies can hold passwords or customer data, so they never
 * reach the log.
 */
export const logAdminAction = ({
  requestId,
  adminId,
  method,
  path,
  status,
}) => {
  console.log(
    JSON.stringify({
      level: "audit",
      requestId,
      adminId,
      method,
      path: sanitizePath(path),
      status,
    })
  );
};
