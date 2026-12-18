/**
 * Map catalog route params and URL search params to the product API query.
 *
 * Keeping this mapping pure keeps the shareable URL and the API request in
 * sync, and makes the contract easy to test.
 */

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PRICE = 5000;

const SORT_OPTIONS = ["priceAsc", "priceDesc", "popularity"];

const GENDER_ALIASES = {
  men: "Men",
  women: "Women",
  unisex: "Unisex",
};

/** Read a numeric query param, returning `null` for missing or invalid input. */
const readNumber = (value) => {
  if (value === null || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Build the `/products/all-products` query for a collection page.
 *
 * @param {string | undefined} collection - `:collection` route segment.
 * @param {URLSearchParams} searchParams - current URL search params.
 */
export const buildProductQuery = (collection, searchParams) => {
  const query = {};
  const collectionValue = collection?.trim();

  // "all" is a UI concept: the API should return every collection.
  if (collectionValue && collectionValue.toLowerCase() !== "all") {
    query.collection = collectionValue;
  }

  ["search", "category", "color", "material", "brand", "size"].forEach(
    (key) => {
      const value = searchParams.get(key);

      if (value) {
        query[key] = value;
      }
    }
  );

  const gender = searchParams.get("gender");

  if (gender) {
    query.gender = GENDER_ALIASES[gender.toLowerCase()] ?? gender;
  }

  const minPrice = readNumber(searchParams.get("minPrice"));
  const maxPrice = readNumber(searchParams.get("maxPrice"));

  if (minPrice !== null && minPrice > 0) {
    query.minPrice = minPrice;
  }

  if (maxPrice !== null && maxPrice > 0) {
    query.maxPrice = maxPrice;
  }

  const sort = searchParams.get("sort");

  if (SORT_OPTIONS.includes(sort)) {
    query.sortBy = sort;
  }

  const page = readNumber(searchParams.get("page"));

  if (page !== null && page > 1) {
    query.page = page;
  }

  query.pageSize = DEFAULT_PAGE_SIZE;

  return query;
};

/**
 * Strip list-only options before requesting catalogue facet counts.
 *
 * @param {Record<string, unknown>} [query]
 */
export const buildFacetQuery = (query = {}) => {
  const filters = { ...query };

  delete filters.page;
  delete filters.pageSize;
  delete filters.limit;
  delete filters.sortBy;

  return filters;
};
