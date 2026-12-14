import { Router } from "express";
import optionalAuth from "../middlewares/optionalAuth.middleware.js";
import getCart from "../controllers/cart/getCart.controller.js";

const cartRouter = Router();

// @api/cart
// @desc get the current cart (user or guest)

cartRouter.get("/", optionalAuth, getCart);

export default cartRouter;
