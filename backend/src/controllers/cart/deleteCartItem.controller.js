import {
  refreshCart,
  removeCartItem,
} from "../../services/cart.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * DELETE /api/cart/items/:lineId
 *
 * Removes one line from the authenticated user's cart, or from the guest cart
 * identified by the `x-guest-id` header, and returns recalculated totals.
 */
const deleteCartItem = async (req, res, next) => {
  try {
    const cart = await removeCartItem({
      user: req.user?._id,
      guestId: req.get("x-guest-id"),
      lineId: req.params.lineId,
    });

    const updatedCart = await refreshCart(cart._id);

    res.status(200).json({
      success: true,
      message: "Item removed from cart",
      cart: updatedCart,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default deleteCartItem;
