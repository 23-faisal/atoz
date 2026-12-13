import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// Use the locally cached MongoDB binary when available so tests run offline.
const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let mongo;
let Cart;
let Product;
let cartService;

const ownerId = new mongoose.Types.ObjectId();
const customerId = new mongoose.Types.ObjectId();

const baseProduct = {
  description: "A product used by cart service tests.",
  price: 1000,
  countInStock: 10,
  category: "Shirts",
  brand: "AtoZ",
  sizes: ["M"],
  colors: ["Red"],
  collections: "Summer",
  material: "Linen",
  gender: "Men",
  isPublished: true,
  user: ownerId,
};

const createProduct = (overrides = {}) =>
  Product.create({
    ...baseProduct,
    name: "Cart Test Shirt",
    sku: `CART-${Date.now()}-${Math.random()}`,
    images: [{ url: "https://example.com/shirt.jpg", altText: "shirt" }],
    ...overrides,
  });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: Cart } = await import("../src/models/cart.model.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  cartService = await import("../src/services/cart.service.js");
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Cart.deleteMany({});
  await Product.deleteMany({});
});

describe("resolveCartOwner", () => {
  it("prefers the authenticated user", () => {
    expect(
      cartService.resolveCartOwner({ user: customerId, guestId: "guest-1" })
    ).toEqual({ user: customerId });
  });

  it("normalizes a guest id", () => {
    expect(cartService.resolveCartOwner({ guestId: "  guest-1  " })).toEqual({
      guestId: "guest-1",
    });
  });

  it("rejects a request with no owner", () => {
    expect(() => cartService.resolveCartOwner({})).toThrowError(
      "A user or guest id is required to identify a cart"
    );

    try {
      cartService.resolveCartOwner({ guestId: "   " });
    } catch (error) {
      expect(error.statusCode).toBe(400);
    }
  });
});

describe("getOrCreateCart", () => {
  it("creates and persists a cart for a user", async () => {
    const cart = await cartService.getOrCreateCart({ user: customerId });

    expect(cart.user.toString()).toBe(customerId.toString());
    expect(cart.products).toHaveLength(0);
    expect(cart.totalPrice).toBe(0);
    expect(await Cart.countDocuments()).toBe(1);
  });

  it("returns the existing cart instead of creating another", async () => {
    const first = await cartService.getOrCreateCart({ user: customerId });
    const second = await cartService.getOrCreateCart({ user: customerId });

    expect(second._id.toString()).toBe(first._id.toString());
    expect(await Cart.countDocuments()).toBe(1);
  });

  it("tracks guests separately by guest id", async () => {
    const guestCart = await cartService.getOrCreateCart({ guestId: "guest-1" });
    const otherGuestCart = await cartService.getOrCreateCart({
      guestId: "guest-2",
    });

    expect(guestCart.guestId).toBe("guest-1");
    expect(guestCart._id.toString()).not.toBe(otherGuestCart._id.toString());
  });
});

describe("recalculateCartTotals", () => {
  it("sums the current product prices", async () => {
    const shirt = await createProduct({ price: 1000 });
    const cart = await Cart.create({
      user: customerId,
      products: [
        {
          productId: shirt._id,
          name: "Stale name",
          image: "https://example.com/stale.jpg",
          price: 1,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
      totalPrice: 2,
    });

    const recalculated = await cartService.recalculateCartTotals(cart);

    expect(recalculated.totalPrice).toBe(2000);
    expect(recalculated.products[0].price).toBe(1000);
    expect(recalculated.products[0].name).toBe("Cart Test Shirt");
    expect(recalculated.products[0].image).toBe(
      "https://example.com/shirt.jpg"
    );
  });

  it("uses the discount price when one is set", async () => {
    const shirt = await createProduct({ price: 1000, discountPrice: 750 });
    const cart = await Cart.create({
      user: customerId,
      products: [
        {
          productId: shirt._id,
          size: "M",
          color: "Red",
          quantity: 3,
        },
      ],
    });

    const recalculated = await cartService.recalculateCartTotals(cart);

    expect(recalculated.products[0].price).toBe(750);
    expect(recalculated.totalPrice).toBe(2250);
  });

  it("drops lines whose product no longer exists", async () => {
    const shirt = await createProduct({ price: 500 });
    const cart = await Cart.create({
      user: customerId,
      products: [
        {
          productId: shirt._id,
          size: "M",
          color: "Red",
          quantity: 1,
        },
        {
          productId: new mongoose.Types.ObjectId(),
          size: "L",
          color: "Blue",
          quantity: 2,
        },
      ],
      totalPrice: 999,
    });

    const recalculated = await cartService.recalculateCartTotals(cart);

    expect(recalculated.products).toHaveLength(1);
    expect(recalculated.totalPrice).toBe(500);
  });

  it("coerces invalid quantities to one and rounds currency", async () => {
    const shirt = await createProduct({ price: 99.99 });
    const cart = await Cart.create({
      user: customerId,
      products: [
        {
          productId: shirt._id,
          size: "M",
          color: "Red",
          quantity: 0,
        },
        {
          productId: shirt._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });

    const recalculated = await cartService.recalculateCartTotals(cart);

    expect(recalculated.products.map((item) => item.quantity)).toEqual([1, 2]);
    expect(recalculated.totalPrice).toBe(299.97);
  });

  it("returns an empty total for an empty cart", async () => {
    const cart = await Cart.create({ guestId: "empty-guest" });

    const recalculated = await cartService.recalculateCartTotals(cart);

    expect(recalculated.products).toHaveLength(0);
    expect(recalculated.totalPrice).toBe(0);
  });
});
