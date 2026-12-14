import { clearCart } from "../../services/cart.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * DELETE /api/cart
 *
 * Removes every line from the authenticated user's cart, or from the guest cart
 * identified by the `x-guest-id` header. The empty cart is returned.
 */
const clearCartController = async (req, res, next) => {
  try {
    const cart = await clearCart({
      user: req.user?._id,
      guestId: req.get("x-guest-id"),
    });

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      cart,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default clearCartController;
