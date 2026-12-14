import mongoose from "mongoose";
import User from "../../models/user.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import updateUserRoleSchema from "../../validator/updateUserRole.validator.js";

const toPublicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * PATCH /api/admin/users/:id/role
 *
 * Changes a user's role within the `customer|admin` enum. Demoting an admin is
 * refused when it would leave the platform without any administrators.
 */
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = updateUserRoleSchema.parse(req.body);

    if (!mongoose.isValidObjectId(req.params.id)) {
      throw errorHandler(404, "User not found");
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      throw errorHandler(404, "User not found");
    }

    if (user.role === role) {
      return res.status(200).json({
        success: true,
        message: "User role unchanged",
        user: toPublicUser(user),
      });
    }

    if (user.role === "admin" && role === "customer") {
      const otherAdmins = await User.countDocuments({
        role: "admin",
        _id: { $ne: user._id },
      });

      if (otherAdmins === 0) {
        throw errorHandler(400, "Cannot remove the last admin");
      }
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "User role updated successfully",
      user: toPublicUser(user),
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default updateUserRole;
