import {
  addItemToCart,
  recalculateCartTotals,
} from "../../services/cart.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import addCartItemSchema from "../../validator/cartItemSchema.validator.js";

/**
 * POST /api/cart/items
 *
 * Adds a product variant to the authenticated user's cart, or to the guest
 * cart identified by the `x-guest-id` header. Totals are recalculated from the
 * catalogue before the cart is persisted and returned.
 */
const addCartItem = async (req, res, next) => {
  try {
    const { productId, size, color, quantity } = addCartItemSchema.parse(
      req.body
    );

    const cart = await addItemToCart({
      user: req.user?._id,
      guestId: req.get("x-guest-id"),
      productId,
      size,
      color,
      quantity,
    });

    await recalculateCartTotals(cart);
    await cart.save();

    res.status(200).json({
      success: true,
      message: "Item added to cart",
      cart,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default addCartItem;
