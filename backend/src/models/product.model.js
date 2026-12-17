import mongoose from "mongoose";

const lowStockThreshold = Number(process.env.LOW_STOCK_THRESHOLD) || 5;

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    discountPrice: {
      type: Number,
    },
    countInStock: {
      type: Number,
      required: true,
      default: 0,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
    },
    category: {
      type: String,
      required: true,
    },
    brand: {
      type: String,
    },
    sizes: {
      type: [String],
      required: true,
    },
    colors: {
      type: [String],
      required: true,
    },
    collections: {
      type: String,
      required: true,
    },
    material: {
      type: String,
    },
    gender: {
      type: String,
      enum: ["Men", "Women", "Unisex"],
    },
    images: [
      {
        url: {
          type: String,
          required: true,
        },
        altText: {
          type: String,
        },
      },
    ],
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: 0,
    },
    numReviews: {
      type: Number,
      default: 0,
    },
    tags: {
      type: [String],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    metaTitle: {
      type: String,
    },
    metaDescription: {
      type: String,
    },
    metaKeywords: {
      type: String,
    },
    dimensions: {
      length: {
        type: Number,
      },
      width: {
        type: Number,
      },
      height: {
        type: Number,
      },
    },
    weight: {
      type: Number,
    },
  },

  { timestamps: true }
);

/**
 * Low-stock signal used by the storefront and admin tables.
 *
 * Out-of-stock is reported separately (countInStock === 0) rather than as
 * "low", so callers can distinguish sold out from running out.
 */
productSchema.virtual("isLowStock").get(function () {
  return this.countInStock > 0 && this.countInStock <= lowStockThreshold;
});

// Expose the virtual without leaking Mongoose internals such as `_id` changes.
productSchema.set("toJSON", { virtuals: ["isLowStock"] });
productSchema.set("toObject", { virtuals: ["isLowStock"] });

// Storefront listing and sort paths, plus the admin newest-first list.
productSchema.index({ isPublished: 1, _id: 1 });
productSchema.index({ isPublished: 1, createdAt: -1 });
productSchema.index({ isPublished: 1, price: 1 });
productSchema.index({ isPublished: 1, rating: -1 });
productSchema.index({ isPublished: 1, category: 1, gender: 1 });
productSchema.index({ createdAt: -1 });

const Product = mongoose.model("Product", productSchema);
export default Product;
