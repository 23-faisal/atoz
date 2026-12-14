import { create } from "zustand";
import { api } from "@/lib/api.js";
import { createCartApi } from "@/api/cart.js";

export const GUEST_ID_STORAGE_KEY = "atoz:guest-id";

const createEmptyCart = () => ({ products: [], totalPrice: 0 });

const normalizeVariant = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const matchesVariant = (line, item) =>
  String(line.productId) === String(item.productId) &&
  normalizeVariant(line.size) === normalizeVariant(item.size) &&
  normalizeVariant(line.color) === normalizeVariant(item.color);

const roundCurrency = (value) => Math.round(value * 100) / 100;

const calculateTotal = (products) =>
  roundCurrency(
    products.reduce(
      (total, line) => total + Number(line.price || 0) * Number(line.quantity || 0),
      0
    )
  );

const normalizeCart = (cart) => ({
  ...cart,
  products: Array.isArray(cart?.products) ? cart.products : [],
  totalPrice:
    typeof cart?.totalPrice === "number" ? cart.totalPrice : 0,
});

const extractCart = (payload) => normalizeCart(payload?.cart);

const defaultGenerateGuestId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `guest-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

/**
 * Read the persisted guest id, creating one on first visit.
 *
 * A stable id lets visitors keep a cart between page loads before signing in.
 */
export const resolveGuestId = (storage, generateGuestId) => {
  try {
    const stored = storage?.getItem(GUEST_ID_STORAGE_KEY);

    if (stored) {
      return stored;
    }

    const generated = generateGuestId();
    storage?.setItem(GUEST_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    // Storage can be unavailable in private browsing; the cart still works
    // for the current page session.
    return generateGuestId();
  }
};

const runMutation = async (set, get, optimisticUpdate, request) => {
  const previous = get().cart;

  set({
    cart: optimisticUpdate(previous),
    mutating: true,
    error: null,
  });

  try {
    const payload = await request();
    const cart = extractCart(payload);

    set({ cart, mutating: false });
    return cart;
  } catch (error) {
    // Roll back to the last server-confirmed cart.
    set({
      cart: previous,
      mutating: false,
      error: error?.message || "Cart update failed",
    });
    throw error;
  }
};

/**
 * Build a cart store bound to an API client and storage.
 *
 * Dependencies are injectable so tests can run without a network or browser
 * storage. The app uses the shared `api` client and `localStorage`.
 *
 * @param {{ get: Function, post: Function, patch: Function, delete: Function }} client
 * @param {{ storage?: Storage|null, generateGuestId?: () => string }} [options]
 */
export const createCartStore = (client = api, options = {}) => {
  const cartApi = createCartApi(client);
  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof localStorage !== "undefined"
        ? localStorage
        : null;
  const generateGuestId = options.generateGuestId || defaultGenerateGuestId;
  const guestId = resolveGuestId(storage, generateGuestId);

  return create((set, get) => ({
    cart: createEmptyCart(),
    guestId,
    loading: false,
    mutating: false,
    initialized: false,
    error: null,

    /**
     * Load the current cart, creating an empty one on the server if needed.
     */
    fetchCart: async () => {
      set({ loading: true, error: null });

      try {
        const payload = await cartApi.getCart(guestId);
        const cart = extractCart(payload);

        set({ cart, loading: false, initialized: true });
        return cart;
      } catch (error) {
        set({
          loading: false,
          initialized: true,
          error: error?.message || "Could not load the cart",
        });
        throw error;
      }
    },

    /**
     * Add a variant, optimistically merging it into a matching line.
     */
    addItem: async (item) => {
      const { productId, size, color, quantity = 1 } = item;

      return runMutation(
        set,
        get,
        (cart) => {
          const products = cart.products.map((line) => ({ ...line }));
          const existing = products.find((line) => matchesVariant(line, item));

          if (existing) {
            existing.quantity = Number(existing.quantity || 0) + quantity;
          } else {
            products.push({
              ...item,
              _id: `pending-${productId}-${size}-${color}`,
              quantity,
            });
          }

          return {
            ...cart,
            products,
            totalPrice: calculateTotal(products),
          };
        },
        () => cartApi.addCartItem(guestId, { productId, size, color, quantity })
      );
    },

    /**
     * Change a line's quantity, rolling back if the server rejects it.
     */
    updateItem: async (lineId, quantity) =>
      runMutation(
        set,
        get,
        (cart) => {
          const products = cart.products.map((line) =>
            String(line._id) === String(lineId)
              ? { ...line, quantity }
              : line
          );

          return {
            ...cart,
            products,
            totalPrice: calculateTotal(products),
          };
        },
        () => cartApi.updateCartItem(guestId, lineId, quantity)
      ),

    /**
     * Remove one line, rolling back if the server rejects it.
     */
    removeItem: async (lineId) =>
      runMutation(
        set,
        get,
        (cart) => {
          const products = cart.products.filter(
            (line) => String(line._id) !== String(lineId)
          );

          return {
            ...cart,
            products,
            totalPrice: calculateTotal(products),
          };
        },
        () => cartApi.removeCartItem(guestId, lineId)
      ),

    /**
     * Remove every line, rolling back if the server rejects it.
     */
    clearCart: async () =>
      runMutation(
        set,
        get,
        () => createEmptyCart(),
        () => cartApi.clearCart(guestId)
      ),

    clearError: () => set({ error: null }),
  }));
};

export const useCartStore = createCartStore();

export default useCartStore;
