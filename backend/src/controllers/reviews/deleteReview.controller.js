import Review from "../../models/review.model.js";
import {
  findPublishedProduct,
  recalculateProductRating,
} from "../../services/review.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * DELETE /api/products/:id/reviews
 *
 * Removes the caller's review. Another user's review is indistinguishable from
 * a missing one, so ownership cannot be probed.
 */
const deleteReview = async (req, res, next) => {
  try {
    const product = await findPublishedProduct(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const review = await Review.findOneAndDelete({
      product: product._id,
      user: req.user._id,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found",
      });
    }

    const summary = await recalculateProductRating(product._id);

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully",
      product: {
        _id: product._id,
        rating: summary.rating,
        numReviews: summary.numReviews,
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default deleteReview;
