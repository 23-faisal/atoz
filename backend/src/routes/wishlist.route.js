import { Router } from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import getWishlist from "../controllers/wishlist/getWishlist.controller.js";
import addWishlistItem from "../controllers/wishlist/addWishlistItem.controller.js";
import removeWishlistItem from "../controllers/wishlist/removeWishlistItem.controller.js";

const wishlistRouter = Router();

// Every wishlist operation is scoped to the signed-in user.

wishlistRouter.get("/", authMiddleware, getWishlist);
wishlistRouter.post("/", authMiddleware, addWishlistItem);
wishlistRouter.delete("/:productId", authMiddleware, removeWishlistItem);

export default wishlistRouter;
