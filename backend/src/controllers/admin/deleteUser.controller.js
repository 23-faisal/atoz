import mongoose from "mongoose";
import Cart from "../../models/cart.model.js";
import User from "../../models/user.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";

/**
 * DELETE /api/admin/users/:id
 *
 * Removes a user account. Administrators cannot delete themselves, and the
 * platform must keep at least one admin. The user's cart is cleared first so a
 * failed user delete leaves no orphaned cart behind; order history is kept for
 * accounting and is not touched.
 */
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      throw errorHandler(404, "User not found");
    }

    if (String(id) === String(req.user._id)) {
      throw errorHandler(400, "You cannot delete your own account");
    }

    const user = await User.findById(id);

    if (!user) {
      throw errorHandler(404, "User not found");
    }

    if (user.role === "admin") {
      const otherAdmins = await User.countDocuments({
        role: "admin",
        _id: { $ne: user._id },
      });

      if (otherAdmins === 0) {
        throw errorHandler(400, "Cannot remove the last admin");
      }
    }

    await Cart.deleteMany({ user: user._id });
    await user.deleteOne();

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
      user: { _id: user._id },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default deleteUser;
