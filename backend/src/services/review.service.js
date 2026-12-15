import mongoose from "mongoose";
import Product from "../models/product.model.js";
import Review from "../models/review.model.js";

/**
 * Find a published product, treating malformed ids as missing.
 *
 * Reviews are only exposed for live catalogue entries, so every review
 * controller starts with the same lookup.
 *
 * @param {string} productId
 * @returns {Promise<object|null>}
 */
export const findPublishedProduct = async (productId) => {
  if (!mongoose.isValidObjectId(productId)) {
    return null;
  }

  return Product.findOne({ _id: productId, isPublished: true });
};

/**
 * Recompute the denormalized rating summary stored on the product.
 *
 * Ratings are rounded to one decimal so repeated averaging does not produce
 * long floating point values in product listings.
 *
 * @param {string|mongoose.Types.ObjectId} productId
 * @returns {Promise<{ rating: number, numReviews: number }>}
 */
export const recalculateProductRating = async (productId) => {
  const [stats] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId) } },
    {
      $group: {
        _id: "$product",
        numReviews: { $sum: 1 },
        rating: { $avg: "$rating" },
      },
    },
  ]);

  const numReviews = stats?.numReviews ?? 0;
  const rating = numReviews > 0 ? Math.round(stats.rating * 10) / 10 : 0;

  await Product.updateOne({ _id: productId }, { $set: { rating, numReviews } });

  return { rating, numReviews };
};
