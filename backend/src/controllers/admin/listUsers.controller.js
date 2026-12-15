import User from "../../models/user.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { paginationMeta, sendSuccess } from "../../utils/response.js";
import adminUsersQuerySchema from "../../validator/adminUsersQuery.validator.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

// Never select the password hash, even by accident.
const PUBLIC_FIELDS = "name email role createdAt updatedAt";

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * GET /api/admin/users
 *
 * Paginated user list for administrators. Supports `role` filtering and a
 * `search` over name/email. Passwords are excluded in the projection.
 */
const listUsers = async (req, res, next) => {
  try {
    const parsed = adminUsersQuerySchema.parse(req.query);

    const currentPage = parsed.page ?? 1;
    const currentPageSize = Math.min(
      parsed.pageSize ?? parsed.limit ?? DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE
    );

    const filter = {};

    if (parsed.role) {
      filter.role = parsed.role;
    }

    if (parsed.search) {
      const regex = new RegExp(escapeRegex(parsed.search), "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select(PUBLIC_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip((currentPage - 1) * currentPageSize)
        .limit(currentPageSize),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: "Users fetched successfully",
      data: {
        ...paginationMeta({
          total,
          page: currentPage,
          pageSize: currentPageSize,
        }),
        users,
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default listUsers;
