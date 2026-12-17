import { AUDITED_METHODS, logAdminAction } from "../utils/auditLog.js";
import { sanitizePath } from "../utils/logger.js";
import { recordAdminAction } from "../services/auditLog.service.js";

/**
 * Record every state-changing request an administrator makes.
 *
 * Mounted on the private route groups before their routers. It waits for the
 * response to finish, then writes only when the authenticated caller is an
 * admin, so customer mutations and anonymous requests stay out of the trail.
 * The structured log line is written immediately; persistence is best-effort
 * so a database problem can never fail the admin's completed request.
 */
const adminAudit = (req, res, next) => {
  if (!AUDITED_METHODS.has(req.method)) {
    return next();
  }

  res.on("finish", () => {
    if (req.user?.role !== "admin") {
      return;
    }

    const entry = {
      requestId: req.id,
      adminId: String(req.user._id),
      method: req.method,
      path: sanitizePath(req.originalUrl || req.url),
      status: res.statusCode,
    };

    logAdminAction(entry);

    recordAdminAction(entry).catch((error) => {
      console.error(
        JSON.stringify({
          level: "error",
          event: "audit_persist_failed",
          requestId: entry.requestId,
          name: error?.name ?? "Error",
          message: error?.message ?? "Unknown error",
        })
      );
    });
  });

  return next();
};

export default adminAudit;
