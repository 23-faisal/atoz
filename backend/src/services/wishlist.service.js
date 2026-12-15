import Wishlist from "../models/wishlist.model.js";

// Only catalogue-safe fields are exposed; drafts are filtered out on read.
export const WISHLIST_PRODUCT_FIELDS =
  "name price discountPrice images rating numReviews countInStock isPublished";

/**
 * Products currently in the user's wishlist.
 *
 * @param {string|import("mongoose").Types.ObjectId} userId
 * @returns {Promise<Array<object>>}
 */
export const getWishlistProducts = async (userId) => {
  const wishlist = await Wishlist.findOne({ user: userId }).populate({
    path: "products",
    select: WISHLIST_PRODUCT_FIELDS,
    match: { isPublished: true },
  });

  return wishlist?.products ?? [];
};

/**
 * Add a product once. `$addToSet` keeps the endpoint idempotent.
 */
export const addWishlistProduct = async (userId, productId) => {
  await Wishlist.findOneAndUpdate(
    { user: userId },
    { $addToSet: { products: productId } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  return getWishlistProducts(userId);
};

/**
 * Remove a product. Removing something that is not saved is a no-op so a
 * double-click or stale tab does not produce an error.
 */
export const removeWishlistProduct = async (userId, productId) => {
  await Wishlist.updateOne({ user: userId }, { $pull: { products: productId } });

  return getWishlistProducts(userId);
};
