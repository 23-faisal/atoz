import path from "node:path";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import requestId from "./middlewares/requestId.middleware.js";
import requestLogger from "./middlewares/requestLogger.middleware.js";
import noStore from "./middlewares/noStore.middleware.js";
import adminAudit from "./middlewares/adminAudit.middleware.js";
import errorMiddleware from "./middlewares/error.middleware.js";
import {
  apiRateLimiter,
  cartRateLimiter,
} from "./middlewares/rateLimit.middleware.js";
import userRouter from "./routes/user.route.js";
import adminRouter from "./routes/admin.route.js";
import productsRouter from "./routes/product.route.js";
import cartRouter from "./routes/cart.route.js";
import ordersRouter from "./routes/order.route.js";
import wishlistRouter from "./routes/wishlist.route.js";
import couponRouter from "./routes/coupon.route.js";
import errorHandler from "./utils/errorHandler.js";
import getHealth from "./controllers/health.controller.js";
import { sendSuccess } from "./utils/response.js";
import { loadFrontendAssets } from "./config/frontend.js";
import { trustProxySetting } from "./config/trustProxy.js";

const app = express();
const frontendAssets = loadFrontendAssets();

// Only trust X-Forwarded-For when an operator explicitly configures proxies.
app.set("trust proxy", trustProxySetting());

const parseOrigins = (value) =>
  typeof value === "string"
    ? value
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean)
    : [];

const defaultAllowedOrigins = ["http://localhost:5173"];
const configuredOrigins = [
  ...new Set([
    ...parseOrigins(process.env.CLIENT_URL),
    ...parseOrigins(process.env.RENDER_EXTERNAL_URL),
  ]),
];
const allowedOrigins =
  configuredOrigins.length > 0 ? configuredOrigins : defaultAllowedOrigins;

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Product images are hosted on Cloudinary in production.
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
  })
);
app.use(requestId);
app.use(requestLogger);
app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header (curl, server-to-server) are allowed.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(errorHandler(403, "Origin not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  if (frontendAssets) {
    res.set("Cache-Control", "no-cache");
    return res.sendFile(frontendAssets.indexPath);
  }

  return sendSuccess(res, { message: "Welcome to the backend server" });
});

// @api/health — liveness/readiness probe (registered before the limiter)
app.get("/api/health", getHealth);

// General per-IP cap for all API routes; route-specific limiters still apply.
app.use("/api", apiRateLimiter);

// API routes
// @api/users
app.use("/api/users", noStore, userRouter);

// @api/admin
app.use("/api/admin", noStore, adminAudit, adminRouter);

// @api/products
app.use("/api/products", adminAudit, productsRouter);

// @api/cart
app.use("/api/cart", noStore, cartRateLimiter, cartRouter);

// @api/orders
app.use("/api/orders", noStore, adminAudit, ordersRouter);

// @api/wishlist
app.use("/api/wishlist", noStore, wishlistRouter);

// @api/coupons
app.use("/api/coupons", noStore, couponRouter);

if (frontendAssets) {
  // Hashed Vite assets can be cached aggressively; the HTML entry point must
  // always revalidate so a deploy picks up new asset names.
  app.use(
    "/assets",
    express.static(path.join(frontendAssets.distPath, "assets"), {
      immutable: true,
      maxAge: "1y",
    })
  );
  app.use(
    express.static(frontendAssets.distPath, {
      index: false,
      maxAge: "1h",
    })
  );
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return next();
    }

    if (req.path.startsWith("/assets/") || path.extname(req.path)) {
      return next();
    }

    res.set("Cache-Control", "no-cache");
    return res.sendFile(frontendAssets.indexPath);
  });
}

// 404 error handler
app.use((req, res, next) => {
  const error = errorHandler(404, "Not Found");
  next(error);
});

// global error handler
app.use(errorMiddleware);

export default app;
