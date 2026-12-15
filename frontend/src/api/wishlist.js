import { api } from "@/lib/api.js";

/**
 * Wishlist API calls. Every request is scoped to the signed-in customer by the
 * backend; these helpers never send a user id.
 */

export const getWishlist = () => api.get("/wishlist");

export const addWishlistItem = (productId) =>
  api.post("/wishlist", { productId });

export const removeWishlistItem = (productId) =>
  api.delete(`/wishlist/${productId}`);
