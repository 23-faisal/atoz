import Coupon from "../../models/coupon.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { paginationMeta, sendSuccess } from "../../utils/response.js";
import adminCouponsQuerySchema from "../../validator/adminCouponsQuery.validator.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * GET /api/admin/coupons
 *
 * Paginated coupon list for administrators, newest first. Supports a literal
 * search over coupon codes and filtering by active state.
 */
const listCoupons = async (req, res, next) => {
  try {
    const parsed = adminCouponsQuerySchema.parse(req.query);

    const currentPage = parsed.page ?? 1;
    const currentPageSize = Math.min(
      parsed.pageSize ?? parsed.limit ?? DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE
    );

    const filter = {};

    if (parsed.search) {
      filter.code = new RegExp(escapeRegex(parsed.search), "i");
    }

    if (parsed.isActive !== undefined) {
      filter.isActive = parsed.isActive;
    }

    const [coupons, total] = await Promise.all([
      Coupon.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((currentPage - 1) * currentPageSize)
        .limit(currentPageSize),
      Coupon.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: "Coupons fetched successfully",
      data: {
        ...paginationMeta({
          total,
          page: currentPage,
          pageSize: currentPageSize,
        }),
        coupons,
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default listCoupons;
