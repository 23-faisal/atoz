/**
 * Mark a response as private and uncacheable.
 *
 * Authenticated payloads (profiles, addresses, carts, orders, admin lists) and
 * the auth endpoints themselves must never be stored by a browser or shared
 * proxy, where they could be replayed to another user.
 */
const noStore = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
};

export default noStore;
