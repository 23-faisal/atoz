import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import isAdmin from "../middlewares/isAdmin.middleware.js";
import listUsers from "../controllers/admin/listUsers.controller.js";
import updateUserRole from "../controllers/admin/updateUserRole.controller.js";
import deleteUser from "../controllers/admin/deleteUser.controller.js";
import listProducts from "../controllers/admin/listProducts.controller.js";
import getProduct from "../controllers/admin/getProduct.controller.js";
import updateProductStatus from "../controllers/admin/updateProductStatus.controller.js";
import createUser from "../controllers/admin/createUser.controller.js";
import getDashboardMetrics from "../controllers/admin/getDashboardMetrics.controller.js";
import uploadProductImage from "../controllers/admin/uploadProductImage.controller.js";
import listAuditLogs from "../controllers/admin/listAuditLogs.controller.js";
import listCoupons from "../controllers/admin/listCoupons.controller.js";
import getCoupon from "../controllers/admin/getCoupon.controller.js";
import createCoupon from "../controllers/admin/createCoupon.controller.js";
import updateCoupon from "../controllers/admin/updateCoupon.controller.js";
import deleteCoupon from "../controllers/admin/deleteCoupon.controller.js";
import { uploadSingleImage } from "../middlewares/upload.middleware.js";

const adminRouter = Router();

// @api/admin/users
// @desc list users (admin only)

adminRouter.get("/users", authMiddleware, isAdmin, listUsers);

// @api/admin/users
// @desc create a user (admin only)

adminRouter.post("/users", authMiddleware, isAdmin, createUser);

// @api/admin/users/:id/role
// @desc change a user's role (admin only)

adminRouter.patch("/users/:id/role", authMiddleware, isAdmin, updateUserRole);

// @api/admin/users/:id
// @desc delete a user (admin only)

adminRouter.delete("/users/:id", authMiddleware, isAdmin, deleteUser);

// @api/admin/products
// @desc list every product, including drafts (admin only)

adminRouter.get("/products", authMiddleware, isAdmin, listProducts);

// @api/admin/products/:id
// @desc get one product, including drafts (admin only)

adminRouter.get("/products/:id", authMiddleware, isAdmin, getProduct);

// @api/admin/products/:id/status
// @desc publish or unpublish a product (admin only)

adminRouter.patch(
  "/products/:id/status",
  authMiddleware,
  isAdmin,
  updateProductStatus
);

// @api/admin/metrics
// @desc dashboard totals and recent orders (admin only)

adminRouter.get("/metrics", authMiddleware, isAdmin, getDashboardMetrics);

// @api/admin/audit-logs
// @desc list persisted admin audit entries (admin only)

adminRouter.get("/audit-logs", authMiddleware, isAdmin, listAuditLogs);

// @api/admin/coupons
// @desc list coupons with search and active-state filtering (admin only)

adminRouter.get("/coupons", authMiddleware, isAdmin, listCoupons);

// @api/admin/coupons/:id
// @desc get one coupon for editing (admin only)

adminRouter.get("/coupons/:id", authMiddleware, isAdmin, getCoupon);

// @api/admin/coupons
// @desc create a coupon (admin only)

adminRouter.post("/coupons", authMiddleware, isAdmin, createCoupon);

// @api/admin/coupons/:id
// @desc update a coupon (admin only)

adminRouter.patch("/coupons/:id", authMiddleware, isAdmin, updateCoupon);

// @api/admin/coupons/:id
// @desc delete a coupon (admin only)

adminRouter.delete("/coupons/:id", authMiddleware, isAdmin, deleteCoupon);

// @api/admin/uploads/image
// @desc upload one product image to Cloudinary (admin only)

adminRouter.post(
  "/uploads/image",
  authMiddleware,
  isAdmin,
  uploadSingleImage,
  uploadProductImage
);

export default adminRouter;
