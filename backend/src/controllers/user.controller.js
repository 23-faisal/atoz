import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { normalizeError } from "../utils/errorHandler.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../validator/userSchema.validator.js";
import { mergeGuestCart } from "../services/cart.service.js";
import {
  issueEmailVerificationToken,
  sendEmailVerification,
  verifyEmailAddress,
} from "../services/emailVerification.service.js";
import {
  issuePasswordResetToken,
  resetPasswordWithToken,
  sendPasswordReset,
} from "../services/passwordReset.service.js";
import {
  clearAuthCookies,
  createRefreshSession,
  getRefreshToken,
  hashRefreshToken,
  prepareRefreshRotation,
  revokeRefreshSession,
  setAuthCookies,
  signAccessToken,
} from "../utils/authSession.js";

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  emailVerified: Boolean(user.emailVerified),
});

const INVALID_VERIFICATION_TOKEN_MESSAGE =
  "Invalid or expired verification token";
const RESEND_VERIFICATION_MESSAGE =
  "If your email needs verification, a verification email has been sent";
const FORGOT_PASSWORD_MESSAGE =
  "If an account exists for that email, a password reset link has been sent";
const INVALID_PASSWORD_RESET_TOKEN_MESSAGE =
  "Invalid or expired password reset token";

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

    const verificationToken = issueEmailVerificationToken(newUser);
    const session = createRefreshSession(newUser);
    await newUser.save();

    // Delivery is best-effort: a provider outage must not lose the account or
    // block sign-in. The user can request a fresh link later.
    await sendEmailVerification(newUser, verificationToken);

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

// @desc    Verify the email address from an emailed token
// @route   POST /api/users/verify-email
// @access  Public (token possession)

const verifyEmail = async (req, res, next) => {
  try {
    const { token } = verifyEmailSchema.parse(req.body);
    const user = await verifyEmailAddress(token);

    if (!user) {
      return res.status(400).json({
        success: false,
        message: INVALID_VERIFICATION_TOKEN_MESSAGE,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Issue a fresh verification email for the signed-in user
// @route   POST /api/users/resend-verification
// @access  Private

const resendVerificationEmail = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Use the same response for verified and unverified accounts so the
    // endpoint cannot be used to probe account state.
    if (!user.emailVerified) {
      const verificationToken = issueEmailVerificationToken(user);
      await user.save();
      await sendEmailVerification(user, verificationToken);
    }

    return res.status(200).json({
      success: true,
      message: RESEND_VERIFICATION_MESSAGE,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Request a password-reset email
// @route   POST /api/users/forgot-password
// @access  Public

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const user = await User.findOne({ email });

    // Always return the same generic response, whether or not the email is
    // registered, so the endpoint cannot be used to enumerate accounts.
    if (user) {
      const resetToken = issuePasswordResetToken(user);
      await user.save();
      await sendPasswordReset(user, resetToken);
    }

    return res.status(200).json({
      success: true,
      message: FORGOT_PASSWORD_MESSAGE,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

// @desc    Set a new password from an emailed reset token
// @route   POST /api/users/reset-password
// @access  Public (token possession)

const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = resetPasswordSchema.parse(req.body);

    const hashedPassword = bcrypt.hashSync(
      newPassword,
      Number(process.env.SALT_ROUNDS)
    );

    const user = await resetPasswordWithToken(token, hashedPassword);

    if (!user) {
      return res.status(400).json({
        success: false,
        message: INVALID_PASSWORD_RESET_TOKEN_MESSAGE,
      });
    }

    // Every session was revoked server-side; also clear any cookies carried by
    // this client so a stale browser session is removed immediately.
    clearAuthCookies(res);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully",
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

    const rotation = prepareRefreshRotation(rawToken);

    // Conditional pipeline update: only the first concurrent request holding an
    // unexpired token can consume it; the replacement session is written in
    // the same atomic operation.
    const user = await User.findOneAndUpdate(
      rotation.filter,
      rotation.update,
      { updatePipeline: true, returnDocument: "after" }
    );

    if (!user) {
      // If the presented token exists but expired, prune expired sessions so
      // stale credentials do not accumulate on the user document.
      await User.updateOne(
        { "refreshTokens.tokenHash": rotation.presentedTokenHash },
        {
          $pull: {
            refreshTokens: { expiresAt: { $lte: rotation.createdAt } },
          },
        }
      );

      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token",
      });
    }

    const token = signAccessToken(user);
    setAuthCookies(res, {
      accessToken: token,
      refreshToken: rotation.token,
      refreshExpiresAt: rotation.expiresAt,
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
  forgotPassword,
  getUserProfile,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshAccessToken,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
};
