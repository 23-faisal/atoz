import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { normalizeError } from "../utils/errorHandler.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "../validator/userSchema.validator.js";
import { mergeGuestCart } from "../services/cart.service.js";
import {
  clearAuthCookies,
  createRefreshSession,
  getRefreshToken,
  hashRefreshToken,
  revokeRefreshSession,
  rotateRefreshSession,
  setAuthCookies,
  signAccessToken,
} from "../utils/authSession.js";

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
});

// @desc    Register user
// @route   POST /api/users/register

const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = registerSchema.parse(req.body);

    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    const hashedPassword = bcrypt.hashSync(
      password,
      Number(process.env.SALT_ROUNDS)
    );

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
    });

    const session = createRefreshSession(newUser);
    await newUser.save();

    const token = signAccessToken(newUser);
    setAuthCookies(res, {
      accessToken: token,
      refreshToken: session.token,
      refreshExpiresAt: session.expiresAt,
    });

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: publicUser(newUser),
      token,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Login user
// @route   POST /api/users/login

const loginUser = async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await User.findOne({ email }).select("+refreshTokens");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    try {
      // Visitors keep the lines they added before signing in.
      await mergeGuestCart({
        user: user._id,
        guestId: req.get("x-guest-id"),
      });
    } catch {
      // A cart merge problem must never block authentication.
    }

    const session = createRefreshSession(user);
    await user.save();

    const token = signAccessToken(user);
    setAuthCookies(res, {
      accessToken: token,
      refreshToken: session.token,
      refreshExpiresAt: session.expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: "User logged in successfully",
      user: publicUser(user),
      token,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Rotate the refresh session and issue a fresh access token
// @route   POST /api/users/refresh
// @access  Public (requires the refresh cookie)

const refreshAccessToken = async (req, res, next) => {
  try {
    const rawToken = getRefreshToken(req);

    if (!rawToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token required",
      });
    }

    const user = await User.findOne({
      "refreshTokens.tokenHash": hashRefreshToken(rawToken),
    }).select("+refreshTokens");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token",
      });
    }

    const rotated = rotateRefreshSession(user, rawToken);
    // Persist the rotation or the removal of an expired session.
    await user.save();

    if (!rotated.ok) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token",
      });
    }

    const token = signAccessToken(user);
    setAuthCookies(res, {
      accessToken: token,
      refreshToken: rotated.token,
      refreshExpiresAt: rotated.expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: "Session refreshed successfully",
      user: publicUser(user),
      token,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private

const getUserProfile = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "User profile fetched successfully",
      user: publicUser(user),
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Change the signed-in user's password
// @route   POST /api/users/password
// @access  Private

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(
      req.body
    );

    const user = await User.findById(req.user._id).select("+refreshTokens");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!bcrypt.compareSync(currentPassword, user.password)) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = bcrypt.hashSync(
      newPassword,
      Number(process.env.SALT_ROUNDS)
    );

    // A password change signs every other device out, then issues a fresh
    // session for the caller so they stay signed in. Bumping tokenVersion
    // also invalidates access tokens issued before the change.
    user.refreshTokens = [];
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    const session = createRefreshSession(user);
    await user.save();

    const token = signAccessToken(user);
    setAuthCookies(res, {
      accessToken: token,
      refreshToken: session.token,
      refreshExpiresAt: session.expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: "Password updated successfully",
      user: publicUser(user),
      token,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Logout user
// @route   POST /api/users/logout
// @access  Public

const logoutUser = async (req, res) => {
  try {
    const rawToken = getRefreshToken(req);

    if (rawToken) {
      const user = await User.findOne({
        "refreshTokens.tokenHash": hashRefreshToken(rawToken),
      }).select("+refreshTokens");

      if (user) {
        revokeRefreshSession(user, rawToken);
        await user.save();
      }
    }
  } catch {
    // Revocation is best effort; the cookies are still cleared below.
  }

  clearAuthCookies(res);

  return res.status(200).json({
    success: true,
    message: "User logged out successfully",
  });
};

// @desc    Logout the signed-in user from every device
// @route   POST /api/users/logout-all
// @access  Private

const logoutAllSessions = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("+refreshTokens");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.refreshTokens = [];
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    clearAuthCookies(res);

    return res.status(200).json({
      success: true,
      message: "User logged out of all sessions successfully",
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default registerUser;
export {
  changePassword,
  getUserProfile,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshAccessToken,
};
