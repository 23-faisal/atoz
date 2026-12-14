import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import {
  GUEST_ID_STORAGE_KEY,
  createCartStore,
  resolveGuestId,
} from "@/store/cartStore";

const createStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));

  return {
    data,
    getItem: vi.fn((key) => data.get(key) ?? null),
    setItem: vi.fn((key, value) => data.set(key, value)),
  };
};

const makeClient = () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
});

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

const makeLine = (overrides = {}) => ({
  _id: "line-1",
  productId: "product-1",
  name: "Cart Shirt",
  image: "https://example.com/shirt.jpg",
  price: 1000,
  size: "M",
  color: "Red",
  quantity: 1,
  ...overrides,
});

const makeCart = (products = [], totalPrice = 0) => ({
  _id: "cart-1",
  products,
  totalPrice,
});

const variant = (overrides = {}) => ({
  productId: "product-1",
  size: "M",
  color: "Red",
  quantity: 1,
  ...overrides,
});

let client;
let storage;
let store;

beforeEach(() => {
  client = makeClient();
  storage = createStorage();
  store = createCartStore(client, {
    storage,
    generateGuestId: () => "guest-1",
  });
});

describe("guest identity", () => {
  it("creates and persists a guest id on first use", () => {
    expect(store.getState().guestId).toBe("guest-1");
    expect(storage.setItem).toHaveBeenCalledWith(
      GUEST_ID_STORAGE_KEY,
      "guest-1"
    );
  });

  it("reuses a stored guest id", () => {
    const stored = createStorage({ [GUEST_ID_STORAGE_KEY]: "existing-guest" });
    const other = createCartStore(client, { storage: stored });

    expect(other.getState().guestId).toBe("existing-guest");
    expect(stored.setItem).not.toHaveBeenCalled();
  });

  it("falls back to a generated id when storage is unavailable", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const other = createCartStore(client, {
      storage: broken,
      generateGuestId: () => "fallback-guest",
    });

    expect(other.getState().guestId).toBe("fallback-guest");
  });

  it("returns the stored id through resolveGuestId", () => {
    const stored = createStorage({ [GUEST_ID_STORAGE_KEY]: "guest-9" });

    expect(resolveGuestId(stored, () => "guest-new")).toBe("guest-9");
  });
});

describe("fetchCart", () => {
  it("loads the cart and sends the guest id", async () => {
    const cart = makeCart([makeLine({ quantity: 2 })], 2000);
    client.get.mockResolvedValue({ success: true, cart });

    const result = await store.getState().fetchCart();

    expect(client.get).toHaveBeenCalledWith("/cart", {
      headers: { "x-guest-id": "guest-1" },
    });
    expect(result).toEqual(cart);
    expect(store.getState()).toMatchObject({
      cart,
      loading: false,
      initialized: true,
      error: null,
    });
  });

  it("normalizes a cart without products", async () => {
    client.get.mockResolvedValue({ success: true, cart: { _id: "cart-1" } });

    await store.getState().fetchCart();

    expect(store.getState().cart).toEqual({ _id: "cart-1", products: [], totalPrice: 0 });
  });

  it("stores the error and rethrows on failure", async () => {
    client.get.mockRejectedValue(
      new ApiError("Network request failed", { status: 0 })
    );

    await expect(store.getState().fetchCart()).rejects.toThrow(
      "Network request failed"
    );

    expect(store.getState()).toMatchObject({
      loading: false,
      initialized: true,
      error: "Network request failed",
    });
  });
});

describe("addItem", () => {
  it("posts the variant and stores the authoritative cart", async () => {
    const cart = makeCart([makeLine({ quantity: 2 })], 2000);
    client.post.mockResolvedValue({ success: true, cart });

    const result = await store.getState().addItem(variant({ quantity: 2 }));

    expect(client.post).toHaveBeenCalledWith(
      "/cart/items",
      variant({ quantity: 2 }),
      { headers: { "x-guest-id": "guest-1" } }
    );
    expect(result).toEqual(cart);
    expect(store.getState().cart).toEqual(cart);
    expect(store.getState().mutating).toBe(false);
  });

  it("optimistically increments a matching line", async () => {
    const pending = deferred();
    store.setState({ cart: makeCart([makeLine({ quantity: 1 })], 1000) });
    client.post.mockReturnValue(pending.promise);

    const request = store.getState().addItem(variant({ quantity: 2 }));

    expect(store.getState().cart.products[0].quantity).toBe(3);
    expect(store.getState().cart.totalPrice).toBe(3000);
    expect(store.getState().mutating).toBe(true);

    pending.resolve({
      success: true,
      cart: makeCart([makeLine({ quantity: 3 })], 3000),
    });
    await request;

    expect(store.getState().cart.products[0].quantity).toBe(3);
    expect(store.getState().mutating).toBe(false);
  });

  it("adds a provisional line for a new variant", async () => {
    const pending = deferred();
    store.setState({ cart: makeCart([], 0) });
    client.post.mockReturnValue(pending.promise);

    const request = store
      .getState()
      .addItem(variant({ productId: "product-2", quantity: 2 }));

    expect(store.getState().cart.products).toHaveLength(1);
    expect(store.getState().cart.products[0]).toMatchObject({
      productId: "product-2",
      quantity: 2,
      _id: "pending-product-2-M-Red",
    });

    pending.resolve({ success: true, cart: makeCart([makeLine()], 1000) });
    await request;

    expect(store.getState().cart.products).toHaveLength(1);
    expect(store.getState().cart.products[0]._id).toBe("line-1");
  });

  it("rolls back the optimistic line when the request fails", async () => {
    const original = makeCart([makeLine({ quantity: 1 })], 1000);
    store.setState({ cart: original });
    client.post.mockRejectedValue(
      new ApiError("Only 1 more item(s) can be added", { status: 400 })
    );

    await expect(
      store.getState().addItem(variant({ quantity: 5 }))
    ).rejects.toThrow("Only 1 more item(s) can be added");

    expect(store.getState().cart).toEqual(original);
    expect(store.getState().mutating).toBe(false);
    expect(store.getState().error).toBe("Only 1 more item(s) can be added");
  });
});

describe("updateItem", () => {
  it("optimistically updates the quantity and total", async () => {
    const pending = deferred();
    const original = makeCart([makeLine({ quantity: 1 })], 1000);
    store.setState({ cart: original });
    client.patch.mockReturnValue(pending.promise);

    const request = store.getState().updateItem("line-1", 3);

    expect(store.getState().cart.products[0].quantity).toBe(3);
    expect(store.getState().cart.totalPrice).toBe(3000);
    expect(store.getState().mutating).toBe(true);

    pending.resolve({
      success: true,
      cart: makeCart([makeLine({ quantity: 3 })], 3000),
    });
    await request;

    expect(client.patch).toHaveBeenCalledWith(
      "/cart/items/line-1",
      { quantity: 3 },
      { headers: { "x-guest-id": "guest-1" } }
    );
    expect(store.getState().cart.totalPrice).toBe(3000);
  });

  it("rolls back an over-stock rejection", async () => {
    const original = makeCart([makeLine({ quantity: 2 })], 2000);
    store.setState({ cart: original });
    client.patch.mockRejectedValue(
      new ApiError("Only 10 item(s) are available", { status: 400 })
    );

    await expect(store.getState().updateItem("line-1", 11)).rejects.toThrow(
      "Only 10 item(s) are available"
    );

    expect(store.getState().cart).toEqual(original);
    expect(store.getState().error).toBe("Only 10 item(s) are available");
  });
});

describe("removeItem", () => {
  it("optimistically removes a line and stores the server cart", async () => {
    const pending = deferred();
    store.setState({
      cart: makeCart(
        [makeLine({ _id: "line-1" }), makeLine({ _id: "line-2", quantity: 2 })],
        3000
      ),
    });
    client.delete.mockReturnValue(pending.promise);

    const request = store.getState().removeItem("line-1");

    expect(store.getState().cart.products).toHaveLength(1);
    expect(store.getState().cart.products[0]._id).toBe("line-2");
    expect(store.getState().cart.totalPrice).toBe(2000);

    pending.resolve({
      success: true,
      cart: makeCart([makeLine({ _id: "line-2", quantity: 2 })], 2000),
    });
    await request;

    expect(client.delete).toHaveBeenCalledWith("/cart/items/line-1", {
      headers: { "x-guest-id": "guest-1" },
    });
    expect(store.getState().cart.products).toHaveLength(1);
  });

  it("restores the line when removal fails", async () => {
    const original = makeCart([makeLine({ _id: "line-1" })], 1000);
    store.setState({ cart: original });
    client.delete.mockRejectedValue(
      new ApiError("Cart item not found", { status: 404 })
    );

    await expect(store.getState().removeItem("line-1")).rejects.toThrow(
      "Cart item not found"
    );

    expect(store.getState().cart).toEqual(original);
  });
});

describe("clearCart", () => {
  it("optimistically clears the cart", async () => {
    const pending = deferred();
    store.setState({ cart: makeCart([makeLine()], 1000) });
    client.delete.mockReturnValue(pending.promise);

    const request = store.getState().clearCart();

    expect(store.getState().cart).toEqual({ products: [], totalPrice: 0 });

    pending.resolve({ success: true, cart: makeCart([], 0) });
    await request;

    expect(client.delete).toHaveBeenCalledWith("/cart", {
      headers: { "x-guest-id": "guest-1" },
    });
    expect(store.getState().cart.totalPrice).toBe(0);
  });

  it("restores the cart when clearing fails", async () => {
    const original = makeCart([makeLine()], 1000);
    store.setState({ cart: original });
    client.delete.mockRejectedValue(
      new ApiError("Network request failed", { status: 0 })
    );

    await expect(store.getState().clearCart()).rejects.toThrow(
      "Network request failed"
    );

    expect(store.getState().cart).toEqual(original);
  });
});

describe("clearError", () => {
  it("resets the error state", () => {
    store.setState({ error: "Something went wrong" });

    store.getState().clearError();

    expect(store.getState().error).toBeNull();
  });
});
