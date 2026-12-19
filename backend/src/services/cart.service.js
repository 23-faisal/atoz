import { randomUUID } from "node:crypto";
import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import errorHandler from "../utils/errorHandler.js";

export const CHECKOUT_CLAIM_TTL_MS = 2 * 60 * 1000;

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
 * Rebuild the owner's cart as order lines using the current catalogue.
 *
 * Prices, names, and stock always come from the database; anything the client
 * previously sent about cart lines is ignored. Shared by order creation and
 * coupon validation so both agree on the subtotal.
 */
export const buildCartItems = async (user) => {
  const cart = await Cart.findOne({ user });

  if (!cart || cart.products.length === 0) {
    throw errorHandler(400, "Your cart is empty");
  }

  const products = await Product.find({
    _id: { $in: cart.products.map((line) => line.productId) },
  });
  const productsById = new Map(
    products.map((product) => [String(product._id), product])
  );

  const items = cart.products.map((line) => {
    const product = productsById.get(String(line.productId));

    if (!product) {
      throw errorHandler(
        400,
        "A product in your cart is no longer available"
      );
    }

    const quantity = Number(line.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      throw errorHandler(400, "A cart item has an invalid quantity");
    }

    if (quantity > product.countInStock) {
      throw errorHandler(
        400,
        `Only ${product.countInStock} item(s) of ${product.name} are available`
      );
    }

    return {
      productId: product._id,
      name: product.name,
      image: product.images?.[0]?.url,
      price: getEffectivePrice(product),
      size: line.size,
      color: line.color,
      quantity,
    };
  });

  const itemsPrice = roundCurrency(
    items.reduce((total, item) => total + item.price * item.quantity, 0)
  );

  return { cart, items, itemsPrice };
};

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
 * Claim a cart for one checkout attempt.
 *
 * The lock is a single conditional update: only a cart with no active claim
 * (missing or expired) can be claimed, so two concurrent order requests for
 * the same cart can never both proceed. The token lets the winner clear or
 * release only its own claim.
 */
export const claimCartForCheckout = async (cartId) => {
  const claimToken = randomUUID();
  const now = new Date();
  const claimed = await Cart.findOneAndUpdate(
    {
      _id: cartId,
      $or: [
        { checkoutLockExpiresAt: { $exists: false } },
        { checkoutLockExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        checkoutLockToken: claimToken,
        checkoutLockExpiresAt: new Date(now.getTime() + CHECKOUT_CLAIM_TTL_MS),
      },
    },
    { returnDocument: "after" }
  );

  if (!claimed) {
    throw errorHandler(409, "Checkout is already in progress");
  }

  return claimToken;
};

export const releaseCartCheckoutClaim = async (cartId, claimToken) => {
  if (!claimToken) {
    return;
  }

  await Cart.updateOne(
    { _id: cartId, checkoutLockToken: claimToken },
    {
      $unset: {
        checkoutLockToken: 1,
        checkoutLockExpiresAt: 1,
      },
    }
  );
};

/**
 * Empty the cart and release its checkout claim atomically. A missing match
 * means the claim expired or was lost before the order could be finalized.
 */
export const clearCartAfterCheckout = async (cartId, claimToken) => {
  const result = await Cart.updateOne(
    { _id: cartId, checkoutLockToken: claimToken },
    {
      $set: { products: [], totalPrice: 0 },
      $unset: {
        checkoutLockToken: 1,
        checkoutLockExpiresAt: 1,
      },
    }
  );

  if (result.matchedCount !== 1) {
    throw errorHandler(409, "Checkout claim expired; please try again");
  }
};

const normalizeVariant = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

/**
 * Add a line to the owner's cart.
 *
 * The product must be published and the requested size and colour must be
 * offered by it. A matching product+size+colour line is incremented instead of
 * duplicated, and the combined quantity may never exceed available stock.
 */
export const addItemToCart = async ({
  user,
  guestId,
  productId,
  size,
  color,
  quantity,
}) => {
  const product = await Product.findOne({
    _id: productId,
    isPublished: true,
  });

  if (!product) {
    throw errorHandler(404, "Product not found");
  }

  const requestedSize = product.sizes.find(
    (option) => normalizeVariant(option) === normalizeVariant(size)
  );
  const requestedColor = product.colors.find(
    (option) => normalizeVariant(option) === normalizeVariant(color)
  );

  if (!requestedSize) {
    throw errorHandler(400, "Selected size is not available for this product");
  }

  if (!requestedColor) {
    throw errorHandler(400, "Selected color is not available for this product");
  }

  if (product.countInStock <= 0) {
    throw errorHandler(400, "This product is out of stock");
  }

  const owner = resolveCartOwner({ user, guestId });
  const existingCart = await Cart.findOne(owner);

  const existingItem = existingCart?.products.find(
    (item) =>
      String(item.productId) === String(product._id) &&
      normalizeVariant(item.size) === normalizeVariant(requestedSize) &&
      normalizeVariant(item.color) === normalizeVariant(requestedColor)
  );

  const currentQuantity = existingItem ? toQuantity(existingItem.quantity) : 0;
  const newQuantity = currentQuantity + quantity;

  if (newQuantity > product.countInStock) {
    const remaining = product.countInStock - currentQuantity;

    throw errorHandler(
      400,
      remaining > 0
        ? `Only ${remaining} more item(s) can be added`
        : "Requested quantity exceeds available stock"
    );
  }

  const cart = existingCart ?? (await getOrCreateCart({ user, guestId }));

  if (existingItem) {
    existingItem.quantity = newQuantity;
  } else {
    cart.products.push({
      productId: product._id,
      name: product.name,
      image: product.images?.[0]?.url,
      price: getEffectivePrice(product),
      size: requestedSize,
      color: requestedColor,
      quantity,
    });
  }

  return cart;
};

/**
 * Change the quantity of an existing cart line.
 *
 * The line must belong to the owner's cart, and the new quantity may not exceed
 * the product's available stock. Removing a line is handled separately by the
 * delete endpoint; a quantity of zero is rejected here.
 */
export const updateCartItemQuantity = async ({
  user,
  guestId,
  lineId,
  quantity,
}) => {
  const owner = resolveCartOwner({ user, guestId });
  const cart = await Cart.findOne(owner);

  if (!cart) {
    throw errorHandler(404, "Cart not found");
  }

  const item = cart.products.find(
    (line) => String(line._id) === String(lineId)
  );

  if (!item) {
    throw errorHandler(404, "Cart item not found");
  }

  const product = await Product.findById(item.productId);

  if (!product) {
    throw errorHandler(404, "Product not found");
  }

  if (product.countInStock <= 0) {
    throw errorHandler(400, "This product is out of stock");
  }

  if (quantity > product.countInStock) {
    throw errorHandler(
      400,
      `Only ${product.countInStock} item(s) are available`
    );
  }

  item.quantity = quantity;

  return cart;
};

/**
 * Remove a single line from the owner's cart.
 */
export const removeCartItem = async ({ user, guestId, lineId }) => {
  const owner = resolveCartOwner({ user, guestId });
  const cart = await Cart.findOne(owner);

  if (!cart) {
    throw errorHandler(404, "Cart not found");
  }

  const itemIndex = cart.products.findIndex(
    (line) => String(line._id) === String(lineId)
  );

  if (itemIndex === -1) {
    throw errorHandler(404, "Cart item not found");
  }

  cart.products.splice(itemIndex, 1);

  return cart;
};

/**
 * Remove every line from the owner's cart.
 *
 * Clearing is idempotent: a missing cart is created and returned empty.
 */
export const clearCart = async ({ user, guestId }) => {
  const cart = await getOrCreateCart({ user, guestId });

  cart.products = [];
  cart.totalPrice = 0;

  return cart;
};

/**
 * Merge a guest cart into the logged-in user's cart.
 *
 * Matching product+size+color lines are combined, new lines are added, and
 * quantities are capped at available stock. A missing user cart adopts the
 * guest cart; the guest cart is removed once its lines have been merged.
 */
export const mergeGuestCart = async ({ user, guestId } = {}) => {
  const normalizedGuestId =
    typeof guestId === "string" ? guestId.trim() : "";

  if (!user || !normalizedGuestId) {
    return null;
  }

  const guestCart = await Cart.findOne({ guestId: normalizedGuestId });

  if (!guestCart) {
    return null;
  }

  const userCart = await Cart.findOne({ user });

  if (!userCart) {
    guestCart.user = user;
    guestCart.guestId = undefined;

    await recalculateCartTotals(guestCart);
    await guestCart.save();

    return guestCart;
  }

  const products = await Product.find({
    _id: { $in: guestCart.products.map((line) => line.productId) },
  });
  const productsById = new Map(
    products.map((product) => [String(product._id), product])
  );

  guestCart.products.forEach((guestLine) => {
    const product = productsById.get(String(guestLine.productId));
    const stock = Number(product?.countInStock ?? 0);

    if (!product || stock <= 0) {
      return;
    }

    const existingItem = userCart.products.find(
      (line) =>
        String(line.productId) === String(guestLine.productId) &&
        normalizeVariant(line.size) === normalizeVariant(guestLine.size) &&
        normalizeVariant(line.color) === normalizeVariant(guestLine.color)
    );
    const guestQuantity = toQuantity(guestLine.quantity);

    if (existingItem) {
      existingItem.quantity = Math.min(
        toQuantity(existingItem.quantity) + guestQuantity,
        stock
      );
      return;
    }

    userCart.products.push({
      productId: guestLine.productId,
      size: guestLine.size,
      color: guestLine.color,
      quantity: Math.min(guestQuantity, stock),
    });
  });

  await recalculateCartTotals(userCart);
  await userCart.save();
  await guestCart.deleteOne();

  return userCart;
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
