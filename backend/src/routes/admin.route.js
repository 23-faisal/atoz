import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import isAdmin from "../middlewares/isAdmin.middleware.js";
import listUsers from "../controllers/admin/listUsers.controller.js";
import updateUserRole from "../controllers/admin/updateUserRole.controller.js";

const adminRouter = Router();

// @api/admin/users
// @desc list users (admin only)

adminRouter.get("/users", authMiddleware, isAdmin, listUsers);

// @api/admin/users/:id/role
// @desc change a user's role (admin only)

adminRouter.patch("/users/:id/role", authMiddleware, isAdmin, updateUserRole);

export default adminRouter;
