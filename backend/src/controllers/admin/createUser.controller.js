import bcrypt from "bcryptjs";
import User from "../../models/user.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import createUserSchema from "../../validator/createUser.validator.js";

const toPublicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * POST /api/admin/users
 *
 * Creates an account from the admin UI. The password is hashed before it is
 * stored and never returned in the response.
 */
const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role } = createUserSchema.parse(req.body);

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw errorHandler(409, "A user with this email already exists");
    }

    const hashedPassword = bcrypt.hashSync(
      password,
      Number(process.env.SALT_ROUNDS) || 10
    );

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user: toPublicUser(user),
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default createUser;
