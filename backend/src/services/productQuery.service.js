import errorHandler from "../utils/errorHandler.js";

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
 * Build the public product filter shared by list and facet queries.
 *
 * Only published products are ever matched. Invalid price bounds throw a
 * 400 error so both endpoints reject malformed filters consistently.
 *
 * @param {Record<string, unknown>} [filters]
 * @returns {Record<string, unknown>}
 */
export const buildPublicProductFilter = (filters = {}) => {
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
    featured,
  } = filters;

  const query = { isPublished: true };

  if (featured === true || featured === "true" || featured === "1") {
    query.isFeatured = true;
  }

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

  return query;
};

export default buildPublicProductFilter;
