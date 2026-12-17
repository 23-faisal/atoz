import AuditLog from "../models/auditLog.model.js";

/**
 * Persist one administrative mutation for later investigation.
 *
 * Callers treat persistence as best-effort after the response has finished;
 * the structured stdout line remains the immediate trace.
 */
export const recordAdminAction = async ({
  requestId,
  adminId,
  method,
  path,
  status,
}) => {
  await AuditLog.create({
    requestId,
    admin: adminId,
    method,
    path,
    status,
  });
};
