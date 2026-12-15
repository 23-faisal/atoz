import Review from "../../models/review.model.js";
import {
  findPublishedProduct,
  recalculateProductRating,
} from "../../services/review.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import reviewSchema from "../../validator/review.validator.js";

/**
 * POST /api/products/:id/reviews
 *
 * Creates the caller's review, or updates it when one already exists. Keeping
 * the endpoint idempotent per user/product matches the unique index.
 */
const upsertReview = async (req, res, next) => {
  try {
    const product = await findPublishedProduct(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const { rating, comment } = reviewSchema.parse(req.body);
    const commentText = comment?.length > 0 ? comment : undefined;

    let review = await Review.findOne({
      product: product._id,
      user: req.user._id,
    });
    let created = false;

    if (review) {
      review.rating = rating;
      review.comment = commentText;
      await review.save();
    } else {
      review = await Review.create({
        product: product._id,
        user: req.user._id,
        rating,
        comment: commentText,
      });
      created = true;
    }

    const summary = await recalculateProductRating(product._id);

    return res.status(created ? 201 : 200).json({
      success: true,
      message: created
        ? "Review created successfully"
        : "Review updated successfully",
      review,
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

export default upsertReview;
