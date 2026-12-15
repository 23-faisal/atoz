import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import requestLogger from "./middlewares/requestLogger.middleware.js";
import { cartRateLimiter } from "./middlewares/rateLimit.middleware.js";
import userRouter from "./routes/user.route.js";
import adminRouter from "./routes/admin.route.js";
import productsRouter from "./routes/product.route.js";
import cartRouter from "./routes/cart.route.js";
import ordersRouter from "./routes/order.route.js";
import paymentRouter from "./routes/payment.route.js";
import wishlistRouter from "./routes/wishlist.route.js";
import couponRouter from "./routes/coupon.route.js";
import errorHandler from "./utils/errorHandler.js";

const app = express();

const defaultAllowedOrigins = ["http://localhost:5173"];
const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins =
  configuredOrigins.length > 0 ? configuredOrigins : defaultAllowedOrigins;

app.use(helmet());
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
  res.status(200).json({
    message: "Welcome to the backend server",
  });
});

// API routes
// @api/users
app.use("/api/users", userRouter);

// @api/admin
app.use("/api/admin", adminRouter);

// @api/products
app.use("/api/products", productsRouter);

// @api/cart
app.use("/api/cart", cartRateLimiter, cartRouter);

// @api/orders
app.use("/api/orders", ordersRouter);

// @api/payments
app.use("/api/payments", paymentRouter);

// @api/wishlist
app.use("/api/wishlist", wishlistRouter);

// @api/coupons
app.use("/api/coupons", couponRouter);

// 404 error handler
app.use((req, res, next) => {
  const error = errorHandler(404, "Not Found");
  next(error);
});

// global error handler
app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  const payload = {
    success: false,
    message,
  };

  if (err.details) {
    payload.details = err.details;
  }

  payload.stack = process.env.NODE_ENV === "production" ? null : err.stack;

  res.status(statusCode).json(payload);
});

export default app;
