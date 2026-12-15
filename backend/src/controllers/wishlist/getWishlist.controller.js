import { getWishlistProducts } from "../../services/wishlist.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/wishlist
 *
 * The signed-in customer's saved products, drafts excluded.
 */
const getWishlist = async (req, res, next) => {
  try {
    const products = await getWishlistProducts(req.user._id);

    return res.status(200).json({
      success: true,
      message: "Wishlist fetched successfully",
      products,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default getWishlist;
