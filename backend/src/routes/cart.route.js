import { Router } from "express";
import optionalAuth from "../middlewares/optionalAuth.middleware.js";
import getCart from "../controllers/cart/getCart.controller.js";
import addCartItem from "../controllers/cart/addCartItem.controller.js";

const cartRouter = Router();

// @api/cart
// @desc get the current cart (user or guest)

cartRouter.get("/", optionalAuth, getCart);

// @api/cart/items
// @desc add a product variant to the current cart

cartRouter.post("/items", optionalAuth, addCartItem);

export default cartRouter;
