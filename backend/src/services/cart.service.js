import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import errorHandler from "../utils/errorHandler.js";

/**
 * Resolve the cart owner from a request.
 *
 * Authenticated users own their cart by `user`; visitors are tracked by
 * `guestId`. One of the two is required.
 */
export const resolveCartOwner = ({ user, guestId } = {}) => {
  if (user) {
    return { user };
  }

  const normalizedGuestId =
    typeof guestId === "string" ? guestId.trim() : "";

  if (normalizedGuestId) {
    return { guestId: normalizedGuestId };
  }

  throw errorHandler(400, "A user or guest id is required to identify a cart");
};

/** The price a customer actually pays for a product. */
export const getEffectivePrice = (product) => {
  const { discountPrice, price } = product;

  return typeof discountPrice === "number" && discountPrice > 0
    ? discountPrice
    : price;
};

const toQuantity = (value) => {
  const quantity = Number(value);

  return Number.isInteger(quantity) && quantity > 0 ? quantity : 1;
};

const roundCurrency = (value) => Math.round(value * 100) / 100;

/**
 * Load the owner's cart, creating an empty one on first use.
 */
export const getOrCreateCart = async ({ user, guestId } = {}) => {
  const owner = resolveCartOwner({ user, guestId });

  const existingCart = await Cart.findOne(owner);

  if (existingCart) {
    return existingCart;
  }

  return Cart.create({ ...owner, products: [], totalPrice: 0 });
};

/**
 * Refresh every line from the current product data and recompute the total.
 *
 * Product names, images, and prices are snapshots, so they must not be trusted
 * once the catalogue changes. Lines whose product no longer exists are dropped;
 * the caller decides whether to persist the result.
 */
export const recalculateCartTotals = async (cart) => {
  const productIds = cart.products.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: productIds } });
  const productsById = new Map(
    products.map((product) => [String(product._id), product])
  );

  const items = [];
  let totalPrice = 0;

  cart.products.forEach((item) => {
    const product = productsById.get(String(item.productId));

    if (!product) {
      return;
    }

    const quantity = toQuantity(item.quantity);
    const price = getEffectivePrice(product);

    item.name = product.name;
    item.image = product.images?.[0]?.url ?? item.image;
    item.price = price;
    item.quantity = quantity;

    items.push(item);
    totalPrice += price * quantity;
  });

  cart.products = items;
  cart.totalPrice = roundCurrency(totalPrice);

  return cart;
};
