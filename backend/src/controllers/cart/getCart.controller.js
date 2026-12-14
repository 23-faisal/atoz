import {
  getOrCreateCart,
  recalculateCartTotals,
} from "../../services/cart.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/cart
 *
 * Returns the cart for the authenticated user, or for the guest identified by
 * the `x-guest-id` header. Prices and totals always come from the catalogue.
 */
const getCart = async (req, res, next) => {
  try {
    const cart = await getOrCreateCart({
      user: req.user?._id,
      guestId: req.get("x-guest-id"),
    });

    await recalculateCartTotals(cart);
    await cart.save();

    res.status(200).json({
      success: true,
      message: "Cart fetched successfully",
      cart,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getCart;
