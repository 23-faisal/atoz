import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { getAuthToken } from "../utils/authToken.js";
import { JWT_ALGORITHM } from "../utils/authSession.js";

/**
 * Attach `req.user` when a valid token is present, but allow anonymous
 * requests through so guests can use the cart.
 */
const optionalAuth = async (req, res, next) => {
  const token = getAuthToken(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
    const user = await User.findById(decoded._id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default optionalAuth;
