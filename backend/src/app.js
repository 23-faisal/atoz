import express from "express";
import cors from "cors";
import userRouter from "./routes/user.route.js";
import productsRouter from "./routes/product.route.js";
import errorHandler from "./utils/errorHandler.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.status(200).json({
    message: "Welcome to the backend server",
  });
});

// API routes
// @api/users
app.use("/api/users", userRouter);

// @api/products
app.use("/api/products", productsRouter);

// 404 error handler
app.use((req, res, next) => {
  const error = errorHandler(404, "Not Found");
  next(error);
});

// global error handler
app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  res.status(statusCode).json({
    success: false,
    message,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
});

export default app;
