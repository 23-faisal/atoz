import { randomUUID } from "node:crypto";
import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import errorHandler from "../utils/errorHandler.js";

export const CHECKOUT_CLAIM_TTL_MS = 2 * 60 * 1000;
export const CART_MERGE_CLAIM_TTL_MS = 2 * 60 * 1000;

const MAX_CART_UPDATE_ATTEMPTS = 10;
const CART_CONFLICT_MESSAGE = "Cart changed while updating; please retry";
const CART_MERGE_MESSAGE = "Cart is being merged; please retry";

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
 *
 * Upserting against the unique owner indexes ensures concurrent first requests
 * share one cart instead of creating duplicates that lose lines.
 */
export const getOrCreateCart = async ({ user, guestId } = {}) => {
  const owner = resolveCartOwner({ user, guestId });
  const existingCart = await Cart.findOne(owner);

  if (existingCart) {
    return existingCart;
  }

  try {
    return await Cart.findOneAndUpdate(
      owner,
      {
        $setOnInsert: {
          ...owner,
          products: [],
          totalPrice: 0,
          cartRevision: 0,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
  } catch (error) {
    if (error?.code === 11000) {
      const racedCart = await Cart.findOne(owner);

      if (racedCart) {
        return racedCart;
      }
    }

    throw error;
  }
};

const revisionFilter = (revision) =>
  revision === 0 ? { $in: [0, null] } : revision;

const cartNotLockedFilter = (now = new Date()) => ({
  $or: [
    { mergeLockExpiresAt: { $exists: false } },
    { mergeLockExpiresAt: null },
    { mergeLockExpiresAt: { $lte: now } },
  ],
});

const assertCartNotLocked = async (cartId) => {
  const cart = await Cart.findById(cartId).select("+mergeLockExpiresAt");

  if (
    cart?.mergeLockExpiresAt &&
    cart.mergeLockExpiresAt.getTime() > Date.now()
  ) {
    throw errorHandler(409, CART_MERGE_MESSAGE);
  }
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
      $inc: { cartRevision: 1 },
    }
  );

  if (result.matchedCount !== 1) {
    throw errorHandler(409, "Checkout claim expired; please try again");
  }
};

const normalizeVariant = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const escapeRegExp = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const variantPattern = (value) => {
  const normalized = typeof value === "string" ? value.trim() : "";

  return new RegExp(`^\\s*${escapeRegExp(normalized)}\\s*$`, "i");
};

const variantFilter = ({ productId, size, color }) => ({
  productId,
  size: variantPattern(size),
  color: variantPattern(color),
});

const findMatchingLine = (products, { productId, size, color }) =>
  products.find(
    (line) =>
      String(line.productId) === String(productId) &&
      normalizeVariant(line.size) === normalizeVariant(size) &&
      normalizeVariant(line.color) === normalizeVariant(color)
  );

/**
 * Add a line to the owner's cart.
 *
 * The product must be published and the requested size and colour must be
 * offered by it. A matching product+size+colour line is incremented instead of
 * duplicated, and the combined quantity may never exceed available stock.
 * Both the increment and the new-line push are single conditional updates so
 * concurrent cart mutations cannot overwrite each other.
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
  let cart = await Cart.findOne(owner);
  const currentLine = cart
    ? findMatchingLine(cart.products, {
        productId: product._id,
        size: requestedSize,
        color: requestedColor,
      })
    : null;
  const currentQuantity = currentLine ? toQuantity(currentLine.quantity) : 0;

  if (currentQuantity + quantity > product.countInStock) {
    const remaining = product.countInStock - currentQuantity;

    throw errorHandler(
      400,
      remaining > 0
        ? `Only ${remaining} more item(s) can be added`
        : "Requested quantity exceeds available stock"
    );
  }

  if (!cart) {
    cart = await getOrCreateCart(owner);
  }

  const match = variantFilter({
    productId: product._id,
    size: requestedSize,
    color: requestedColor,
  });
  const newLine = {
    productId: product._id,
    name: product.name,
    image: product.images?.[0]?.url,
    price: getEffectivePrice(product),
    size: requestedSize,
    color: requestedColor,
    quantity,
  };

  for (let attempt = 0; attempt < MAX_CART_UPDATE_ATTEMPTS; attempt += 1) {
    const incremented = await Cart.findOneAndUpdate(
      {
        _id: cart._id,
        ...cartNotLockedFilter(),
        products: {
          $elemMatch: {
            ...match,
            quantity: { $lte: product.countInStock - quantity },
          },
        },
      },
      { $inc: { "products.$.quantity": quantity, cartRevision: 1 } },
      { returnDocument: "after" }
    );

    if (incremented) {
      return incremented;
    }

    const pushed =
      quantity <= product.countInStock
        ? await Cart.findOneAndUpdate(
            {
              _id: cart._id,
              ...cartNotLockedFilter(),
              $nor: [{ products: { $elemMatch: match } }],
            },
            {
              $push: { products: { ...newLine } },
              $inc: { cartRevision: 1 },
            },
            { returnDocument: "after" }
          )
        : null;

    if (pushed) {
      return pushed;
    }

    const fresh = await Cart.findById(cart._id).select("+mergeLockExpiresAt");

    if (!fresh) {
      cart = await getOrCreateCart(owner);
      continue;
    }

    if (
      fresh.mergeLockExpiresAt &&
      fresh.mergeLockExpiresAt.getTime() > Date.now()
    ) {
      throw errorHandler(409, CART_MERGE_MESSAGE);
    }

    const existingItem = findMatchingLine(fresh.products, {
      productId: product._id,
      size: requestedSize,
      color: requestedColor,
    });
    const currentQuantity = existingItem ? toQuantity(existingItem.quantity) : 0;

    if (currentQuantity + quantity > product.countInStock) {
      const remaining = product.countInStock - currentQuantity;

      throw errorHandler(
        400,
        remaining > 0
          ? `Only ${remaining} more item(s) can be added`
          : "Requested quantity exceeds available stock"
      );
    }
  }

  throw errorHandler(409, CART_CONFLICT_MESSAGE);
};

/**
 * Change the quantity of an existing cart line.
 *
 * The line must belong to the owner's cart, and the new quantity may not exceed
 * the product's available stock. Removing a line is handled separately by the
 * delete endpoint; a quantity of zero is rejected here. Only the matching line
 * is updated so concurrent changes to other lines are preserved.
 */
export const updateCartItemQuantity = async ({
  user,
  guestId,
  lineId,
  quantity,
}) => {
  const owner = resolveCartOwner({ user, guestId });

  for (let attempt = 0; attempt < MAX_CART_UPDATE_ATTEMPTS; attempt += 1) {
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

    const updated = await Cart.findOneAndUpdate(
      {
        _id: cart._id,
        ...cartNotLockedFilter(),
        "products._id": item._id,
      },
      {
        $set: { "products.$.quantity": quantity },
        $inc: { cartRevision: 1 },
      },
      { returnDocument: "after" }
    );

    if (updated) {
      return updated;
    }

    await assertCartNotLocked(cart._id);
  }

  throw errorHandler(409, CART_CONFLICT_MESSAGE);
};

/**
 * Remove a single line from the owner's cart.
 *
 * Pulling the matching line atomically preserves lines added or changed
 * concurrently in other requests.
 */
export const removeCartItem = async ({ user, guestId, lineId }) => {
  const owner = resolveCartOwner({ user, guestId });

  for (let attempt = 0; attempt < MAX_CART_UPDATE_ATTEMPTS; attempt += 1) {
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

    const updated = await Cart.findOneAndUpdate(
      {
        _id: cart._id,
        ...cartNotLockedFilter(),
        "products._id": item._id,
      },
      {
        $pull: { products: { _id: item._id } },
        $inc: { cartRevision: 1 },
      },
      { returnDocument: "after" }
    );

    if (updated) {
      return updated;
    }

    await assertCartNotLocked(cart._id);
  }

  throw errorHandler(409, CART_CONFLICT_MESSAGE);
};

/**
 * Remove every line from the owner's cart.
 *
 * Clearing is idempotent: a missing cart is created and returned empty.
 */
export const clearCart = async ({ user, guestId }) => {
  const owner = resolveCartOwner({ user, guestId });
  let cart = await getOrCreateCart(owner);

  for (let attempt = 0; attempt < MAX_CART_UPDATE_ATTEMPTS; attempt += 1) {
    const cleared = await Cart.findOneAndUpdate(
      { _id: cart._id, ...cartNotLockedFilter() },
      {
        $set: { products: [], totalPrice: 0 },
        $inc: { cartRevision: 1 },
      },
      { returnDocument: "after" }
    );

    if (cleared) {
      return cleared;
    }

    await assertCartNotLocked(cart._id);
    cart = await getOrCreateCart(owner);
  }

  throw errorHandler(409, CART_CONFLICT_MESSAGE);
};

const mergeLineIntoCart = async ({
  cartId,
  productId,
  size,
  color,
  quantity,
  stock,
}) => {
  const match = variantFilter({ productId, size, color });
  const cappedQuantity = Math.min(quantity, stock);

  for (let attempt = 0; attempt < MAX_CART_UPDATE_ATTEMPTS; attempt += 1) {
    const incremented = await Cart.findOneAndUpdate(
      {
        _id: cartId,
        products: {
          $elemMatch: {
            ...match,
            quantity: { $lte: stock - quantity },
          },
        },
      },
      { $inc: { "products.$.quantity": quantity, cartRevision: 1 } },
      { returnDocument: "after" }
    );

    if (incremented) {
      return;
    }

    const capped = await Cart.findOneAndUpdate(
      {
        _id: cartId,
        products: {
          $elemMatch: {
            ...match,
            quantity: { $gt: stock - quantity },
          },
        },
      },
      {
        $set: { "products.$.quantity": stock },
        $inc: { cartRevision: 1 },
      },
      { returnDocument: "after" }
    );

    if (capped) {
      return;
    }

    const pushed = await Cart.findOneAndUpdate(
      {
        _id: cartId,
        $nor: [{ products: { $elemMatch: match } }],
      },
      {
        $push: {
          products: {
            productId,
            size,
            color,
            quantity: cappedQuantity,
          },
        },
        $inc: { cartRevision: 1 },
      },
      { returnDocument: "after" }
    );

    if (pushed) {
      return;
    }

    const exists = await Cart.exists({ _id: cartId });

    if (!exists) {
      throw errorHandler(404, "Cart not found");
    }
  }

  throw errorHandler(409, CART_CONFLICT_MESSAGE);
};

/**
 * Merge a guest cart into the logged-in user's cart.
 *
 * Matching product+size+color lines are combined, new lines are added, and
 * quantities are capped at available stock. A missing user cart adopts the
 * guest cart; the guest cart is removed once its lines have been merged.
 * A hidden expiring claim ensures only one login applies the guest cart, and
 * per-line atomic updates preserve concurrent user-cart mutations.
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

  const claimToken = randomUUID();
  const now = new Date();
  const claimedGuest = await Cart.findOneAndUpdate(
    {
      _id: guestCart._id,
      guestId: normalizedGuestId,
      $or: [
        { mergeLockExpiresAt: { $exists: false } },
        { mergeLockExpiresAt: null },
        { mergeLockExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        mergeLockToken: claimToken,
        mergeLockExpiresAt: new Date(now.getTime() + CART_MERGE_CLAIM_TTL_MS),
      },
    },
    { returnDocument: "after" }
  );

  if (!claimedGuest) {
    return null;
  }

  try {
    let userCart = await Cart.findOne({ user });

    if (!userCart) {
      let adopted = null;

      try {
        adopted = await Cart.findOneAndUpdate(
          {
            _id: claimedGuest._id,
            guestId: normalizedGuestId,
            mergeLockToken: claimToken,
          },
          {
            $set: { user },
            $unset: {
              guestId: 1,
              mergeLockToken: 1,
              mergeLockExpiresAt: 1,
            },
            $inc: { cartRevision: 1 },
          },
          { returnDocument: "after" }
        );
      } catch (error) {
        if (error?.code !== 11000) {
          throw error;
        }

        userCart = await Cart.findOne({ user });
      }

      if (adopted) {
        return refreshCart(adopted._id);
      }

      if (!userCart) {
        throw errorHandler(409, CART_CONFLICT_MESSAGE);
      }
    }

    const products = await Product.find({
      _id: {
        $in: claimedGuest.products.map((line) => line.productId),
      },
    });
    const productsById = new Map(
      products.map((product) => [String(product._id), product])
    );

    for (const guestLine of claimedGuest.products) {
      const product = productsById.get(String(guestLine.productId));
      const stock = Number(product?.countInStock ?? 0);

      if (!product || stock <= 0) {
        continue;
      }

      await mergeLineIntoCart({
        cartId: userCart._id,
        productId: product._id,
        size: guestLine.size,
        color: guestLine.color,
        quantity: toQuantity(guestLine.quantity),
        stock,
      });
    }

    await Cart.deleteOne({
      _id: claimedGuest._id,
      mergeLockToken: claimToken,
    });

    return refreshCart(userCart._id);
  } catch (error) {
    await Cart.updateOne(
      { _id: claimedGuest._id, mergeLockToken: claimToken },
      { $unset: { mergeLockToken: 1, mergeLockExpiresAt: 1 } }
    );

    throw error;
  }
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

/**
 * Recalculate a cart and persist its refresh only if no other mutation landed
 * in the meantime. Concurrent changes bump `cartRevision`, so a stale refresh
 * retries against the new cart state instead of restoring deleted lines or
 * dropping newly added ones.
 */
export const refreshCart = async (cartId) => {
  for (let attempt = 0; attempt < MAX_CART_UPDATE_ATTEMPTS; attempt += 1) {
    const cart = await Cart.findById(cartId).select("+cartRevision");

    if (!cart) {
      throw errorHandler(404, "Cart not found");
    }

    const revision = Number(cart.cartRevision ?? 0);
    await recalculateCartTotals(cart);

    const updated = await Cart.findOneAndUpdate(
      { _id: cart._id, cartRevision: revisionFilter(revision) },
      {
        $set: {
          products: cart.products,
          totalPrice: cart.totalPrice,
        },
        $inc: { cartRevision: 1 },
      },
      { returnDocument: "after" }
    );

    if (updated) {
      return updated;
    }
  }

  throw errorHandler(409, CART_CONFLICT_MESSAGE);
};
