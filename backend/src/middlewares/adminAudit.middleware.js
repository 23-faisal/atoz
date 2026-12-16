import { AUDITED_METHODS, logAdminAction } from "../utils/auditLog.js";

/**
 * Record every state-changing request an administrator makes.
 *
 * Mounted on the private route groups before their routers. It waits for the
 * response to finish, then logs only when the authenticated caller is an
 * admin, so customer mutations and anonymous requests stay out of the trail.
 */
const adminAudit = (req, res, next) => {
  if (!AUDITED_METHODS.has(req.method)) {
    return next();
  }

  res.on("finish", () => {
    if (req.user?.role !== "admin") {
      return;
    }

    logAdminAction({
      requestId: req.id,
      adminId: String(req.user._id),
      method: req.method,
      path: req.originalUrl || req.url,
      status: res.statusCode,
    });
  });

  return next();
};

export default adminAudit;
