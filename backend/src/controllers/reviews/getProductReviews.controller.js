import Review from "../../models/review.model.js";
import { findPublishedProduct } from "../../services/review.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/products/:id/reviews
 *
 * Public, newest-first review list with only the reviewer's name exposed.
 */
const getProductReviews = async (req, res, next) => {
  try {
    const product = await findPublishedProduct(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const reviews = await Review.find({ product: product._id })
      .sort({ createdAt: -1, _id: -1 })
      .select("rating comment createdAt updatedAt user")
      .populate("user", "name");

    return res.status(200).json({
      success: true,
      message: "Reviews fetched successfully",
      reviews,
      total: reviews.length,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default getProductReviews;
