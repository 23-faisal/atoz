import mongoose from "mongoose";
import Product from "../../models/product.model.js";
import { addWishlistProduct } from "../../services/wishlist.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import wishlistItemSchema from "../../validator/wishlistItem.validator.js";

/**
 * POST /api/wishlist
 *
 * Saves a published product for the signed-in customer. Saving twice is a
 * no-op rather than a duplicate entry.
 */
const addWishlistItem = async (req, res, next) => {
  try {
    const { productId } = wishlistItemSchema.parse(req.body);

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isPublished: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const products = await addWishlistProduct(req.user._id, product._id);

    return res.status(200).json({
      success: true,
      message: "Added to wishlist",
      products,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default addWishlistItem;
