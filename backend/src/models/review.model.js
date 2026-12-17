import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: [1, "Rating must be between 1 and 5"],
      max: [5, "Rating must be between 1 and 5"],
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number",
      },
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, "Review comment cannot exceed 1000 characters"],
    },
  },
  { timestamps: true }
);

// A customer may review a product only once. The compound index also serves
// product-scoped listing queries because `product` is its prefix.
reviewSchema.index({ product: 1, user: 1 }, { unique: true });
// Product-scoped newest-first review listing.
reviewSchema.index({ product: 1, createdAt: -1, _id: -1 });

const Review = mongoose.model("Review", reviewSchema);

export default Review;
