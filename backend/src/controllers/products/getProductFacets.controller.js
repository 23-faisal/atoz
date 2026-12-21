import Product from "../../models/product.model.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { sendSuccess } from "../../utils/response.js";
import { buildPublicProductFilter } from "../../services/productQuery.service.js";

const FACET_DEFINITIONS = [
  { key: "categories", field: "category", isArray: false },
  { key: "genders", field: "gender", isArray: false },
  { key: "colors", field: "colors", isArray: true },
  { key: "sizes", field: "sizes", isArray: true },
  { key: "brands", field: "brand", isArray: false },
  { key: "materials", field: "material", isArray: false },
];

const presentValue = {
  $exists: true,
  $nin: [null, ""],
};

const buildFacetPipeline = (baseQuery, { field, isArray }) => {
  const match = { ...baseQuery };
  delete match[field];

  const pipeline = [{ $match: match }];

  if (isArray) {
    pipeline.push({ $unwind: `$${field}` });
  }

  pipeline.push(
    { $match: { [field]: presentValue } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  );

  return pipeline;
};

const toOptions = (rows = []) =>
  rows
    .map((row) => ({ value: String(row._id), count: row.count }))
    .sort((a, b) => a.value.localeCompare(b.value));

/**
 * Return facet counts for the catalogue filter sidebar.
 *
 * Each facet ignores its own filter so all options within that dimension stay
 * selectable, while the remaining filters, search, and price bounds still
 * apply. Only published products contribute to counts.
 */
const getProductFacets = async (req, res, next) => {
  try {
    const query = buildPublicProductFilter(req.query);
    const pipeline = {
      $facet: Object.fromEntries(
        FACET_DEFINITIONS.map((definition) => [
          definition.key,
          buildFacetPipeline(query, definition),
        ])
      ),
    };

    const [result = {}] = await Product.aggregate([pipeline]);

    const facets = Object.fromEntries(
      FACET_DEFINITIONS.map(({ key }) => [key, toOptions(result[key])])
    );

    return sendSuccess(res, {
      message: "Product facets fetched successfully",
      data: { facets },
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getProductFacets;
