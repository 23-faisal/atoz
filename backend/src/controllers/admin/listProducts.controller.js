import Product from "../../models/product.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { paginationMeta, sendSuccess } from "../../utils/response.js";
import adminProductsQuerySchema from "../../validator/adminProductsQuery.validator.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sortOptions = {
  newest: { createdAt: -1, _id: -1 },
  priceAsc: { price: 1, _id: 1 },
  priceDesc: { price: -1, _id: -1 },
};

/**
 * GET /api/admin/products
 *
 * Lists every product, including unpublished drafts, with search, filters, and
 * pagination. Public product endpoints only show published items, so this is
 * the only way the admin UI can see drafts.
 */
const listProducts = async (req, res, next) => {
  try {
    const parsed = adminProductsQuerySchema.parse(req.query);

    const currentPage = parsed.page ?? 1;
    const currentPageSize = Math.min(
      parsed.pageSize ?? parsed.limit ?? DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE
    );

    const filter = {};

    if (parsed.search) {
      const regex = new RegExp(escapeRegex(parsed.search), "i");
      filter.$or = [
        { name: regex },
        { sku: regex },
        { brand: regex },
        { description: regex },
      ];
    }

    if (parsed.category) {
      filter.category = parsed.category;
    }

    if (parsed.collections) {
      filter.collections = parsed.collections;
    }

    if (parsed.isPublished !== undefined) {
      filter.isPublished = parsed.isPublished;
    }

    const sort = sortOptions[parsed.sortBy ?? "newest"];

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort(sort)
        .skip((currentPage - 1) * currentPageSize)
        .limit(currentPageSize),
      Product.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: "Products fetched successfully",
      data: {
        ...paginationMeta({
          total,
          page: currentPage,
          pageSize: currentPageSize,
        }),
        products,
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default listProducts;
