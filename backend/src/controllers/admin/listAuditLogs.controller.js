import AuditLog from "../../models/auditLog.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { paginationMeta, sendSuccess } from "../../utils/response.js";
import adminAuditQuerySchema from "../../validator/adminAuditQuery.validator.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * GET /api/admin/audit-logs
 *
 * Paginated, newest-first view of persisted admin mutations. Optionally
 * filters by admin id and an inclusive `createdAt` range (`from`/`to`).
 */
const listAuditLogs = async (req, res, next) => {
  try {
    const parsed = adminAuditQuerySchema.parse(req.query);

    const currentPage = parsed.page ?? 1;
    const currentPageSize = Math.min(
      parsed.pageSize ?? parsed.limit ?? DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE
    );

    const filter = {};

    if (parsed.admin) {
      filter.admin = parsed.admin;
    }

    if (parsed.from || parsed.to) {
      filter.createdAt = {};
      if (parsed.from) {
        filter.createdAt.$gte = parsed.from;
      }
      if (parsed.to) {
        filter.createdAt.$lte = parsed.to;
      }
    }

    const [auditLogs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((currentPage - 1) * currentPageSize)
        .limit(currentPageSize)
        .populate("admin", "name email"),
      AuditLog.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: "Audit logs fetched successfully",
      data: {
        ...paginationMeta({
          total,
          page: currentPage,
          pageSize: currentPageSize,
        }),
        auditLogs,
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default listAuditLogs;
