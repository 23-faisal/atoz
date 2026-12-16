import mongoose from "mongoose";
import { sendSuccess } from "../utils/response.js";

// Mongoose reports a live connection as readyState 1.
const CONNECTED = 1;

/**
 * GET /api/health
 *
 * Liveness/readiness probe for a hosting platform. It reports only whether the
 * process is up and the database connection is usable; no versions, hosts,
 * credentials, or stack details are exposed.
 */
const getHealth = (_req, res) => {
  const connected = mongoose.connection.readyState === CONNECTED;

  if (!connected) {
    return res.status(503).json({
      success: false,
      message: "Service unavailable",
      status: "degraded",
      database: "disconnected",
    });
  }

  return sendSuccess(res, {
    message: "Service healthy",
    data: { status: "ok", database: "connected" },
  });
};

export default getHealth;
