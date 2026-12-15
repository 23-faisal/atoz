import mongoose from "mongoose";
import { removeWishlistProduct } from "../../services/wishlist.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * DELETE /api/wishlist/:productId
 *
 * Removes a product from the caller's wishlist. Idempotent: an entry that is
 * already gone (or a product removed from the catalogue) still succeeds.
 */
const removeWishlistItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.productId)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const products = await removeWishlistProduct(
      req.user._id,
      req.params.productId
    );

    return res.status(200).json({
      success: true,
      message: "Removed from wishlist",
      products,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default removeWishlistItem;
