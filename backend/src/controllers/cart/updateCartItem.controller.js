import {
  recalculateCartTotals,
  updateCartItemQuantity,
} from "../../services/cart.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { updateCartItemSchema } from "../../validator/cartItemSchema.validator.js";

/**
 * PATCH /api/cart/items/:lineId
 *
 * Updates the quantity of a line in the authenticated user's cart, or in the
 * guest cart identified by the `x-guest-id` header. Stock is validated against
 * the catalogue and totals are recalculated before the cart is returned.
 */
const updateCartItem = async (req, res, next) => {
  try {
    const { quantity } = updateCartItemSchema.parse(req.body);

    const cart = await updateCartItemQuantity({
      user: req.user?._id,
      guestId: req.get("x-guest-id"),
      lineId: req.params.lineId,
      quantity,
    });

    await recalculateCartTotals(cart);
    await cart.save();

    res.status(200).json({
      success: true,
      message: "Cart updated successfully",
      cart,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default updateCartItem;
