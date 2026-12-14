import { api } from "@/lib/api.js";

const guestHeaders = (guestId) =>
  guestId ? { "x-guest-id": guestId } : undefined;

/**
 * Build the cart API against an injectable HTTP client.
 *
 * The guest id is sent on every request so visitors keep their cart without an
 * account; when a user is authenticated the backend prefers their user cart.
 *
 * @param {{ get: Function, post: Function, patch: Function, delete: Function }} client
 */
export const createCartApi = (client = api) => ({
  getCart: (guestId) => client.get("/cart", { headers: guestHeaders(guestId) }),

  addCartItem: (guestId, item) =>
    client.post("/cart/items", item, { headers: guestHeaders(guestId) }),

  updateCartItem: (guestId, lineId, quantity) =>
    client.patch(
      `/cart/items/${lineId}`,
      { quantity },
      { headers: guestHeaders(guestId) }
    ),

  removeCartItem: (guestId, lineId) =>
    client.delete(`/cart/items/${lineId}`, {
      headers: guestHeaders(guestId),
    }),

  clearCart: (guestId) =>
    client.delete("/cart", { headers: guestHeaders(guestId) }),
});

export const cartApi = createCartApi();

export default cartApi;
