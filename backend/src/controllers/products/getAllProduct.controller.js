import Product from "../../models/product.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import { paginationMeta, sendSuccess } from "../../utils/response.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePriceFilter = (value, label) => {
  if (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return undefined;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw errorHandler(400, `${label} must be a non-negative number`);
  }

  return parsed;
};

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
      collection,
      size,
      color,
      gender,
      minPrice,
      maxPrice,
      search,
      category,
      material,
      brand,
      limit,
      page,
      pageSize,
      sortBy,
    } = req.query;

    // Public reads must never expose draft products.
    let query = { isPublished: true };

    // filter logic

    if (collection && collection.toLowerCase() !== "all") {
      query.collections = collection;
    }

    if (category && category.toLowerCase() !== "all") {
      query.category = category;
    }
    if (material && material.toLowerCase() !== "all") {
      query.material = { $in: material.split(",") };
    }
    if (brand && brand.toLowerCase() !== "all") {
      query.brand = { $in: brand.split(",") };
    }

    if (size && size.toLowerCase() !== "all") {
      query.sizes = { $in: size.split(",") };
    }

    if (color && color.toLowerCase() !== "all") {
      query.colors = { $in: [color] };
    }

    if (gender && gender.toLowerCase() !== "all") {
      query.gender = gender;
    }

    const parsedMinPrice = parsePriceFilter(minPrice, "minPrice");
    const parsedMaxPrice = parsePriceFilter(maxPrice, "maxPrice");

    if (
      parsedMinPrice !== undefined &&
      parsedMaxPrice !== undefined &&
      parsedMinPrice > parsedMaxPrice
    ) {
      throw errorHandler(400, "minPrice cannot be greater than maxPrice");
    }

    if (parsedMinPrice !== undefined || parsedMaxPrice !== undefined) {
      query.price = {};
      if (parsedMinPrice !== undefined) {
        query.price.$gte = parsedMinPrice;
      }
      if (parsedMaxPrice !== undefined) {
        query.price.$lte = parsedMaxPrice;
      }
    }

    if (typeof search === "string" && search.trim() !== "") {
      const searchRegex = {
        $regex: escapeRegex(search.trim()),
        $options: "i",
      };
      query.$or = [
        { name: searchRegex },
        { description: searchRegex },
        { brand: searchRegex },
      ];
    }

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
