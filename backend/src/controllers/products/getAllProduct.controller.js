import Product from "../../models/product.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import {
  buildPublicProductFilter,
} from "../../services/productQuery.service.js";
import { paginationMeta, sendSuccess } from "../../utils/response.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * Parse a pagination query value into a positive integer.
 *
 * Invalid, missing, or non-positive values fall back to `fallback`.
 */
const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

// @desc    Get all products
// @route   GET /api/v1/products
// @access  Public
// @query   collection, size, color

const getAllProducts = async (req, res, next) => {
  try {
    const {
      limit,
      page,
      pageSize,
      sortBy,
    } = req.query;

    // Public reads must never expose draft products.
    const query = buildPublicProductFilter(req.query);

    // sorting logic

    let sort = {};

    if (sortBy) {
      switch (sortBy) {
        case "priceAsc":
          sort = { price: 1 };
          break;
        case "priceDesc":
          sort = { price: -1 };
          break;

        case "popularity":
          sort = { rating: -1 };
          break;
        default:
          break;
      }
    }

    // pagination: `pageSize` is preferred, `limit` is kept for older clients.
    const currentPage = toPositiveInt(page, 1);
    const currentPageSize = Math.min(
      toPositiveInt(pageSize ?? limit, DEFAULT_PAGE_SIZE),
      MAX_PAGE_SIZE
    );

    // fetch products and apply pagination, sorting and limiting

    const [products, total] = await Promise.all([
      Product.find(query)
        .sort({ ...sort, _id: 1 })
        .skip((currentPage - 1) * currentPageSize)
        .limit(currentPageSize),
      Product.countDocuments(query),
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
    next(normalizeError(error));
  }
};

export default getAllProducts;
