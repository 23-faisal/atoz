import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-jwt-secret";
process.env.SALT_ROUNDS = "4";

// Use the locally cached MongoDB binary when available so tests run offline.
const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let Cart;
let Product;
let User;
let customer;
let customerToken;
let buyer;
let product;

const buyerPassword = "secret123";

const ownerId = new mongoose.Types.ObjectId();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Cart } = await import("../src/models/cart.model.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  await Cart.init();

  customer = await User.create({
    name: "Cart Customer",
    email: "cart-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = jwt.sign(
    { _id: customer._id, role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  buyer = await User.create({
    name: "Cart Buyer",
    email: "cart-buyer@atoz.com",
    password: bcrypt.hashSync(buyerPassword, 4),
    role: "customer",
  });

  product = await Product.create({
    name: "Cart Route Shirt",
    description: "Used by cart route tests.",
    price: 1000,
    countInStock: 10,
    sku: "CART-ROUTE-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M", "L"],
    colors: ["Red", "Blue"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    images: [{ url: "https://example.com/shirt.jpg", altText: "shirt" }],
    user: ownerId,
  });
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Cart.deleteMany({});
});

const getCart = (headers = {}) => request(app).get("/api/cart").set(headers);

describe("GET /api/cart", () => {
  it("creates an empty cart for a guest", async () => {
    const response = await getCart({ "x-guest-id": "guest-1" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.cart.products).toEqual([]);
    expect(response.body.cart.totalPrice).toBe(0);
    expect(await Cart.countDocuments({ guestId: "guest-1" })).toBe(1);
  });

  it("returns the same cart on repeat visits", async () => {
    const first = await getCart({ "x-guest-id": "guest-1" });
    const second = await getCart({ "x-guest-id": "guest-1" });

    expect(second.body.cart._id).toBe(first.body.cart._id);
    expect(await Cart.countDocuments()).toBe(1);
  });

  it("returns the authenticated user's cart", async () => {
    const response = await getCart({
      Authorization: `Bearer ${customerToken}`,
    });

    expect(response.status).toBe(200);
    expect(response.body.cart.user).toBe(customer._id.toString());
  });

  it("recalculates prices and totals from the catalogue", async () => {
    await Cart.create({
      user: customer._id,
      products: [
        {
          productId: product._id,
          name: "Old name",
          image: "https://example.com/old.jpg",
          price: 1,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
      totalPrice: 2,
    });

    const response = await getCart({
      Authorization: `Bearer ${customerToken}`,
    });

    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].name).toBe("Cart Route Shirt");
    expect(response.body.cart.products[0].price).toBe(1000);
    expect(response.body.cart.totalPrice).toBe(2000);

    const stored = await Cart.findOne({ user: customer._id });
    expect(stored.totalPrice).toBe(2000);
  });

  it("rejects a request with no cart owner", async () => {
    const response = await getCart();

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A user or guest id is required to identify a cart"
    );
  });

  it("rejects an invalid token instead of silently using the guest cart", async () => {
    const response = await getCart({
      Authorization: "Bearer not-a-real-token",
      "x-guest-id": "guest-1",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });
});

const addCartItem = (body, headers = {}) =>
  request(app).post("/api/cart/items").set(headers).send(body);

const itemBody = (overrides = {}) => ({
  productId: product._id.toString(),
  size: "M",
  color: "Red",
  quantity: 1,
  ...overrides,
});

describe("POST /api/cart/items", () => {
  it("adds a new line and returns the recalculated cart", async () => {
    const response = await addCartItem(itemBody({ quantity: 2 }), {
      "x-guest-id": "guest-add",
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0]).toMatchObject({
      productId: product._id.toString(),
      name: "Cart Route Shirt",
      price: 1000,
      size: "M",
      color: "Red",
      quantity: 2,
    });
    expect(response.body.cart.totalPrice).toBe(2000);

    const stored = await Cart.findOne({ guestId: "guest-add" });
    expect(stored.products).toHaveLength(1);
    expect(stored.products[0].quantity).toBe(2);
    expect(stored.totalPrice).toBe(2000);
  });

  it("increments an existing product+size+color line instead of duplicating it", async () => {
    const headers = { "x-guest-id": "guest-dedupe" };

    await addCartItem(itemBody({ quantity: 1 }), headers);
    const response = await addCartItem(itemBody({ quantity: 2 }), headers);

    expect(response.status).toBe(200);
    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].quantity).toBe(3);
    expect(response.body.cart.totalPrice).toBe(3000);
  });

  it("adds a separate line for a different variant", async () => {
    const headers = { "x-guest-id": "guest-variants" };

    await addCartItem(itemBody(), headers);
    const response = await addCartItem(
      itemBody({ size: "L", color: "Blue" }),
      headers
    );

    expect(response.status).toBe(200);
    expect(response.body.cart.products).toHaveLength(2);
    expect(response.body.cart.totalPrice).toBe(2000);
  });

  it("matches size and color case-insensitively", async () => {
    const response = await addCartItem(
      itemBody({ size: "m", color: "red" }),
      { "x-guest-id": "guest-case" }
    );

    expect(response.status).toBe(200);
    expect(response.body.cart.products[0].size).toBe("M");
    expect(response.body.cart.products[0].color).toBe("Red");
  });

  it("adds to the authenticated user's cart", async () => {
    const response = await addCartItem(itemBody(), {
      Authorization: `Bearer ${customerToken}`,
    });

    expect(response.status).toBe(200);
    expect(response.body.cart.user).toBe(customer._id.toString());
    expect(response.body.cart.products).toHaveLength(1);
  });

  it("rejects a product that does not exist", async () => {
    const response = await addCartItem(
      itemBody({ productId: new mongoose.Types.ObjectId().toString() }),
      { "x-guest-id": "guest-missing" }
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("rejects an unpublished product", async () => {
    const draft = await Product.create({
      name: "Draft Shirt",
      description: "Not visible in the storefront.",
      price: 500,
      countInStock: 5,
      sku: "CART-DRAFT-SHIRT",
      category: "Shirts",
      sizes: ["M"],
      colors: ["Red"],
      collections: "Summer",
      isPublished: false,
      images: [{ url: "https://example.com/draft.jpg" }],
      user: ownerId,
    });

    const response = await addCartItem(
      itemBody({ productId: draft._id.toString() }),
      { "x-guest-id": "guest-draft" }
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("rejects a malformed product id", async () => {
    const response = await addCartItem(itemBody({ productId: "not-an-id" }), {
      "x-guest-id": "guest-bad-id",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects a size the product does not offer", async () => {
    const response = await addCartItem(itemBody({ size: "XL" }), {
      "x-guest-id": "guest-bad-size",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Selected size is not available for this product"
    );
  });

  it("rejects a color the product does not offer", async () => {
    const response = await addCartItem(itemBody({ color: "Green" }), {
      "x-guest-id": "guest-bad-color",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Selected color is not available for this product"
    );
  });

  it("rejects a non-positive quantity", async () => {
    const response = await addCartItem(itemBody({ quantity: 0 }), {
      "x-guest-id": "guest-bad-qty",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects a quantity above available stock", async () => {
    const response = await addCartItem(itemBody({ quantity: 11 }), {
      "x-guest-id": "guest-stock",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Only 10 more item(s) can be added");
    expect(await Cart.countDocuments({ guestId: "guest-stock" })).toBe(0);
  });

  it("limits the combined quantity of a deduplicated line to stock", async () => {
    const headers = { "x-guest-id": "guest-stock-dedupe" };

    await addCartItem(itemBody({ quantity: 6 }), headers);
    const response = await addCartItem(itemBody({ quantity: 6 }), headers);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Only 4 more item(s) can be added");

    const stored = await Cart.findOne({ guestId: "guest-stock-dedupe" });
    expect(stored.products[0].quantity).toBe(6);
    expect(stored.totalPrice).toBe(6000);
  });

  it("requires a cart owner", async () => {
    const response = await addCartItem(itemBody());

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A user or guest id is required to identify a cart"
    );
  });
});

const updateCartItem = (lineId, body, headers = {}) =>
  request(app)
    .patch(`/api/cart/items/${lineId}`)
    .set(headers)
    .send(body);

const addLine = async (headers, overrides = {}) => {
  const response = await addCartItem(itemBody(overrides), headers);

  return response.body.cart.products[0]._id;
};

describe("PATCH /api/cart/items/:lineId", () => {
  it("updates a guest line and recalculates the total", async () => {
    const headers = { "x-guest-id": "guest-update" };
    const lineId = await addLine(headers, { quantity: 2 });

    const response = await updateCartItem(lineId, { quantity: 5 }, headers);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].quantity).toBe(5);
    expect(response.body.cart.totalPrice).toBe(5000);

    const stored = await Cart.findOne({ guestId: "guest-update" });
    expect(stored.products[0].quantity).toBe(5);
    expect(stored.totalPrice).toBe(5000);
  });

  it("updates a line in the authenticated user's cart", async () => {
    const headers = { Authorization: `Bearer ${customerToken}` };
    const lineId = await addLine(headers);

    const response = await updateCartItem(lineId, { quantity: 3 }, headers);

    expect(response.status).toBe(200);
    expect(response.body.cart.user).toBe(customer._id.toString());
    expect(response.body.cart.products[0].quantity).toBe(3);
    expect(response.body.cart.totalPrice).toBe(3000);
  });

  it("rejects a quantity above available stock", async () => {
    const headers = { "x-guest-id": "guest-update-stock" };
    const lineId = await addLine(headers, { quantity: 2 });

    const response = await updateCartItem(lineId, { quantity: 11 }, headers);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Only 10 item(s) are available");

    const stored = await Cart.findOne({ guestId: "guest-update-stock" });
    expect(stored.products[0].quantity).toBe(2);
    expect(stored.totalPrice).toBe(2000);
  });

  it("rejects a non-positive quantity", async () => {
    const headers = { "x-guest-id": "guest-update-zero" };
    const lineId = await addLine(headers);

    for (const quantity of [0, -1]) {
      const response = await updateCartItem(lineId, { quantity }, headers);

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation failed");
    }
  });

  it("returns 404 for a line that does not exist", async () => {
    const headers = { "x-guest-id": "guest-update-missing" };
    await addLine(headers);

    const response = await updateCartItem(
      new mongoose.Types.ObjectId().toString(),
      { quantity: 2 },
      headers
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Cart item not found");
  });

  it("returns 404 when the owner has no cart", async () => {
    const response = await updateCartItem(
      new mongoose.Types.ObjectId().toString(),
      { quantity: 2 },
      { "x-guest-id": "guest-update-no-cart" }
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Cart not found");
  });

  it("does not allow updating another owner's line", async () => {
    const lineId = await addLine({ "x-guest-id": "guest-owner-a" });
    await addLine({ "x-guest-id": "guest-owner-b" });

    const response = await updateCartItem(
      lineId,
      { quantity: 4 },
      { "x-guest-id": "guest-owner-b" }
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Cart item not found");

    const stored = await Cart.findOne({ guestId: "guest-owner-a" });
    expect(stored.products[0].quantity).toBe(1);
  });

  it("requires a cart owner", async () => {
    const response = await updateCartItem(
      new mongoose.Types.ObjectId().toString(),
      { quantity: 2 }
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A user or guest id is required to identify a cart"
    );
  });
});

const deleteCartItem = (lineId, headers = {}) =>
  request(app).delete(`/api/cart/items/${lineId}`).set(headers);

const clearCart = (headers = {}) =>
  request(app).delete("/api/cart").set(headers);

describe("DELETE /api/cart/items/:lineId", () => {
  it("removes one line and recalculates the total", async () => {
    const headers = { "x-guest-id": "guest-remove" };
    const firstLine = await addLine(headers, { size: "M", color: "Red" });
    await addLine(headers, { size: "L", color: "Blue", quantity: 2 });

    const response = await deleteCartItem(firstLine, headers);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].size).toBe("L");
    expect(response.body.cart.totalPrice).toBe(2000);

    const stored = await Cart.findOne({ guestId: "guest-remove" });
    expect(stored.products).toHaveLength(1);
    expect(stored.totalPrice).toBe(2000);
  });

  it("removes the last line and resets the total", async () => {
    const headers = { "x-guest-id": "guest-remove-last" };
    const lineId = await addLine(headers);

    const response = await deleteCartItem(lineId, headers);

    expect(response.status).toBe(200);
    expect(response.body.cart.products).toEqual([]);
    expect(response.body.cart.totalPrice).toBe(0);
  });

  it("removes a line from the authenticated user's cart", async () => {
    const headers = { Authorization: `Bearer ${customerToken}` };
    const lineId = await addLine(headers);

    const response = await deleteCartItem(lineId, headers);

    expect(response.status).toBe(200);
    expect(response.body.cart.user).toBe(customer._id.toString());
    expect(response.body.cart.products).toEqual([]);
  });

  it("returns 404 for a line that does not exist", async () => {
    const headers = { "x-guest-id": "guest-remove-missing" };
    await addLine(headers);

    const response = await deleteCartItem(
      new mongoose.Types.ObjectId().toString(),
      headers
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Cart item not found");
  });

  it("returns 404 when the owner has no cart", async () => {
    const response = await deleteCartItem(
      new mongoose.Types.ObjectId().toString(),
      { "x-guest-id": "guest-remove-no-cart" }
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Cart not found");
  });

  it("does not allow deleting another owner's line", async () => {
    const lineId = await addLine({ "x-guest-id": "guest-remove-a" });
    await addLine({ "x-guest-id": "guest-remove-b" });

    const response = await deleteCartItem(lineId, {
      "x-guest-id": "guest-remove-b",
    });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Cart item not found");

    const stored = await Cart.findOne({ guestId: "guest-remove-a" });
    expect(stored.products).toHaveLength(1);
  });

  it("requires a cart owner", async () => {
    const response = await deleteCartItem(
      new mongoose.Types.ObjectId().toString()
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A user or guest id is required to identify a cart"
    );
  });
});

describe("DELETE /api/cart", () => {
  it("clears every line from a guest cart", async () => {
    const headers = { "x-guest-id": "guest-clear" };
    await addLine(headers, { size: "M", color: "Red" });
    await addLine(headers, { size: "L", color: "Blue" });

    const response = await clearCart(headers);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.cart.products).toEqual([]);
    expect(response.body.cart.totalPrice).toBe(0);

    const stored = await Cart.findOne({ guestId: "guest-clear" });
    expect(stored.products).toEqual([]);
    expect(stored.totalPrice).toBe(0);
  });

  it("clears the authenticated user's cart", async () => {
    const headers = { Authorization: `Bearer ${customerToken}` };
    await addLine(headers);

    const response = await clearCart(headers);

    expect(response.status).toBe(200);
    expect(response.body.cart.user).toBe(customer._id.toString());
    expect(response.body.cart.products).toEqual([]);
  });

  it("returns an empty cart when there is nothing to clear", async () => {
    const headers = { "x-guest-id": "guest-clear-empty" };

    const response = await clearCart(headers);

    expect(response.status).toBe(200);
    expect(response.body.cart.products).toEqual([]);
    expect(response.body.cart.totalPrice).toBe(0);
    expect(await Cart.countDocuments({ guestId: "guest-clear-empty" })).toBe(1);
  });

  it("does not clear another owner's cart", async () => {
    await addLine({ "x-guest-id": "guest-clear-a" });

    const response = await clearCart({ "x-guest-id": "guest-clear-b" });

    expect(response.status).toBe(200);
    expect(response.body.cart.products).toEqual([]);

    const stored = await Cart.findOne({ guestId: "guest-clear-a" });
    expect(stored.products).toHaveLength(1);
  });

  it("requires a cart owner", async () => {
    const response = await clearCart();

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "A user or guest id is required to identify a cart"
    );
  });
});

const loginBuyer = (headers = {}) =>
  request(app)
    .post("/api/users/login")
    .set(headers)
    .send({ email: "cart-buyer@atoz.com", password: buyerPassword });

const getUserCart = (token) =>
  request(app).get("/api/cart").set("Authorization", `Bearer ${token}`);

describe("guest cart merge on login", () => {
  it("merges matching lines into the user cart without duplicating them", async () => {
    await Cart.create({
      guestId: "guest-merge",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });
    await Cart.create({
      user: buyer._id,
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 1,
        },
      ],
    });

    const loginResponse = await loginBuyer({ "x-guest-id": "guest-merge" });

    expect(loginResponse.status).toBe(200);

    const response = await getUserCart(loginResponse.body.token);

    expect(response.status).toBe(200);
    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].quantity).toBe(3);
    expect(response.body.cart.totalPrice).toBe(3000);
    expect(await Cart.countDocuments({ guestId: "guest-merge" })).toBe(0);
  });

  it("adds guest-only variants alongside existing user lines", async () => {
    await Cart.create({
      guestId: "guest-merge-variants",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 1,
        },
        {
          productId: product._id,
          size: "L",
          color: "Blue",
          quantity: 2,
        },
      ],
    });
    await Cart.create({
      user: buyer._id,
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 1,
        },
      ],
    });

    const loginResponse = await loginBuyer({
      "x-guest-id": "guest-merge-variants",
    });
    const response = await getUserCart(loginResponse.body.token);

    expect(response.body.cart.products).toHaveLength(2);
    expect(
      response.body.cart.products.find((line) => line.size === "M").quantity
    ).toBe(2);
    expect(
      response.body.cart.products.find((line) => line.size === "L").quantity
    ).toBe(2);
    expect(response.body.cart.totalPrice).toBe(4000);
  });

  it("adopts the guest cart when the user has no cart", async () => {
    await Cart.create({
      guestId: "guest-merge-new-user",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });

    const loginResponse = await loginBuyer({
      "x-guest-id": "guest-merge-new-user",
    });
    const response = await getUserCart(loginResponse.body.token);

    expect(response.body.cart.user).toBe(buyer._id.toString());
    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.totalPrice).toBe(2000);
    expect(
      await Cart.countDocuments({ guestId: "guest-merge-new-user" })
    ).toBe(0);
    expect(await Cart.countDocuments({ user: buyer._id })).toBe(1);
  });

  it("caps merged quantities at available stock", async () => {
    await Cart.create({
      guestId: "guest-merge-stock",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 6,
        },
      ],
    });
    await Cart.create({
      user: buyer._id,
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 6,
        },
      ],
    });

    const loginResponse = await loginBuyer({
      "x-guest-id": "guest-merge-stock",
    });
    const response = await getUserCart(loginResponse.body.token);

    expect(response.body.cart.products[0].quantity).toBe(10);
    expect(response.body.cart.totalPrice).toBe(10000);
  });

  it("leaves the user cart untouched when no guest id is sent", async () => {
    await Cart.create({
      user: buyer._id,
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });

    const loginResponse = await loginBuyer();
    const response = await getUserCart(loginResponse.body.token);

    expect(response.body.cart.products).toHaveLength(1);
    expect(response.body.cart.products[0].quantity).toBe(2);
    expect(await Cart.countDocuments()).toBe(1);
  });

  it("still logs in when the guest id has no cart", async () => {
    const loginResponse = await loginBuyer({
      "x-guest-id": "guest-with-no-cart",
    });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.token).toBeTruthy();
    expect(await Cart.countDocuments()).toBe(0);
  });
});

describe("atomic cart mutations", () => {
  it("combines concurrent adds for the same new variant without losing units", async () => {
    const headers = { "x-guest-id": "guest-concurrent-add" };

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        addCartItem(itemBody({ quantity: 2 }), headers)
      )
    );

    expect(responses.map((response) => response.status)).toEqual([
      200, 200, 200, 200, 200,
    ]);
    expect(
      await Cart.countDocuments({ guestId: "guest-concurrent-add" })
    ).toBe(1);

    const stored = await Cart.findOne({ guestId: "guest-concurrent-add" });
    expect(stored.products).toHaveLength(1);
    expect(stored.products[0].quantity).toBe(10);
    expect(stored.totalPrice).toBe(10000);
  });

  it("rejects a concurrent add that would exceed stock without corrupting the line", async () => {
    const headers = { "x-guest-id": "guest-concurrent-stock" };

    const responses = await Promise.all([
      addCartItem(itemBody({ quantity: 6 }), headers),
      addCartItem(itemBody({ quantity: 6 }), headers),
    ]);
    const statuses = responses
      .map((response) => response.status)
      .sort((left, right) => left - right);

    expect(statuses).toEqual([200, 400]);

    const rejected = responses.find((response) => response.status === 400);
    expect(rejected.body.message).toBe("Only 4 more item(s) can be added");

    const stored = await Cart.findOne({
      guestId: "guest-concurrent-stock",
    });
    expect(stored.products).toHaveLength(1);
    expect(stored.products[0].quantity).toBe(6);
    expect(stored.totalPrice).toBe(6000);
  });

  it("preserves concurrent adds of distinct variants on a new cart", async () => {
    const headers = { "x-guest-id": "guest-concurrent-variants" };

    const [first, second] = await Promise.all([
      addCartItem(itemBody({ size: "M", color: "Red", quantity: 2 }), headers),
      addCartItem(itemBody({ size: "L", color: "Blue", quantity: 3 }), headers),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(
      await Cart.countDocuments({ guestId: "guest-concurrent-variants" })
    ).toBe(1);

    const stored = await Cart.findOne({
      guestId: "guest-concurrent-variants",
    });
    expect(stored.products).toHaveLength(2);
    expect(
      stored.products.find((line) => line.size === "M" && line.color === "Red")
        .quantity
    ).toBe(2);
    expect(
      stored.products.find(
        (line) => line.size === "L" && line.color === "Blue"
      ).quantity
    ).toBe(3);
    expect(stored.totalPrice).toBe(5000);
  });

  it("keeps concurrent adds, quantity updates, and removals intact", async () => {
    const headers = { "x-guest-id": "guest-concurrent-mixed" };
    const addResponse = async (overrides) => {
      const response = await addCartItem(itemBody(overrides), headers);

      expect(response.status).toBe(200);
      return response.body.cart.products.find(
        (line) =>
          line.size === overrides.size && line.color === overrides.color
      )._id;
    };
    const lineA = await addResponse({ size: "M", color: "Red", quantity: 1 });
    const lineB = await addResponse({ size: "L", color: "Blue", quantity: 1 });
    const lineC = await addResponse({ size: "L", color: "Red", quantity: 1 });

    const [updatedA, updatedB, addedD, removedC] = await Promise.all([
      updateCartItem(lineA, { quantity: 4 }, headers),
      updateCartItem(lineB, { quantity: 5 }, headers),
      addCartItem(itemBody({ size: "M", color: "Blue", quantity: 2 }), headers),
      deleteCartItem(lineC, headers),
    ]);

    expect(updatedA.status).toBe(200);
    expect(updatedB.status).toBe(200);
    expect(addedD.status).toBe(200);
    expect(removedC.status).toBe(200);

    const stored = await Cart.findOne({
      guestId: "guest-concurrent-mixed",
    });
    expect(stored.products).toHaveLength(3);
    expect(
      stored.products.find((line) => line.size === "M" && line.color === "Red")
        .quantity
    ).toBe(4);
    expect(
      stored.products.find(
        (line) => line.size === "L" && line.color === "Blue"
      ).quantity
    ).toBe(5);
    expect(
      stored.products.find(
        (line) => line.size === "M" && line.color === "Blue"
      ).quantity
    ).toBe(2);
    expect(stored.products.some((line) => line._id.equals(lineC))).toBe(false);
    expect(stored.totalPrice).toBe(11000);
  });

  it("does not expose internal cart bookkeeping fields", async () => {
    const headers = { "x-guest-id": "guest-hidden-fields" };
    const hiddenFields = [
      "cartRevision",
      "mergeLockToken",
      "mergeLockExpiresAt",
      "checkoutLockToken",
      "checkoutLockExpiresAt",
    ];
    const expectHidden = (cart) => {
      hiddenFields.forEach((field) => {
        expect(cart).not.toHaveProperty(field);
      });
    };

    const added = await addCartItem(itemBody(), headers);
    expect(added.status).toBe(200);
    expectHidden(added.body.cart);

    const lineId = added.body.cart.products[0]._id;
    const fetched = await getCart(headers);
    expectHidden(fetched.body.cart);

    const updated = await updateCartItem(lineId, { quantity: 2 }, headers);
    expectHidden(updated.body.cart);

    const removed = await deleteCartItem(lineId, headers);
    expectHidden(removed.body.cart);

    const stored = await Cart.findOne({
      guestId: "guest-hidden-fields",
    }).select(
      "+cartRevision +mergeLockToken +mergeLockExpiresAt +checkoutLockToken +checkoutLockExpiresAt"
    );
    expect(typeof stored.cartRevision).toBe("number");
    expect(stored.mergeLockToken).toBeUndefined();
    expect(stored.mergeLockExpiresAt).toBeUndefined();
    expect(stored.checkoutLockToken).toBeUndefined();
    expect(stored.checkoutLockExpiresAt).toBeUndefined();
  });
});

describe("guarded guest cart merge", () => {
  it("reclaims an expired merge claim on login and clears its fields", async () => {
    await Cart.create({
      guestId: "guest-merge-expired-claim",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });
    await Cart.updateOne(
      { guestId: "guest-merge-expired-claim" },
      {
        $set: {
          mergeLockToken: "stale-merge-claim",
          mergeLockExpiresAt: new Date(Date.now() - 60_000),
        },
      }
    );

    const loginResponse = await loginBuyer({
      "x-guest-id": "guest-merge-expired-claim",
    });

    expect(loginResponse.status).toBe(200);

    const userCart = await Cart.findOne({ user: buyer._id }).select(
      "+cartRevision +mergeLockToken +mergeLockExpiresAt"
    );
    expect(userCart).not.toBeNull();
    expect(userCart.guestId).toBeUndefined();
    expect(userCart.products).toHaveLength(1);
    expect(userCart.products[0].quantity).toBe(2);
    expect(userCart.totalPrice).toBe(2000);
    expect(typeof userCart.cartRevision).toBe("number");
    expect(userCart.mergeLockToken).toBeUndefined();
    expect(userCart.mergeLockExpiresAt).toBeUndefined();
    expect(
      await Cart.countDocuments({ guestId: "guest-merge-expired-claim" })
    ).toBe(0);
  });

  it("defers merging and blocks mutations while an active merge claim exists", async () => {
    const guestCart = await Cart.create({
      guestId: "guest-merge-active-claim",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });
    await Cart.create({
      user: buyer._id,
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 1,
        },
      ],
    });
    await Cart.updateOne(
      { _id: guestCart._id },
      {
        $set: {
          mergeLockToken: "active-merge-claim",
          mergeLockExpiresAt: new Date(Date.now() + 60_000),
        },
      }
    );
    const headers = { "x-guest-id": "guest-merge-active-claim" };

    const loginResponse = await loginBuyer(headers);

    expect(loginResponse.status).toBe(200);
    expect(
      await Cart.countDocuments({ guestId: "guest-merge-active-claim" })
    ).toBe(1);
    const unchangedUserCart = await Cart.findOne({ user: buyer._id });
    expect(unchangedUserCart.products[0].quantity).toBe(1);

    const lineId = guestCart.products[0]._id;
    const blockedAdd = await addCartItem(itemBody({ quantity: 1 }), headers);
    const blockedUpdate = await updateCartItem(lineId, { quantity: 3 }, headers);
    const blockedDelete = await deleteCartItem(lineId, headers);
    const blockedClear = await clearCart(headers);

    expect(blockedAdd.status).toBe(409);
    expect(blockedAdd.body.message).toBe("Cart is being merged; please retry");
    expect(blockedUpdate.status).toBe(409);
    expect(blockedUpdate.body.message).toBe("Cart is being merged; please retry");
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.message).toBe("Cart is being merged; please retry");
    expect(blockedClear.status).toBe(409);
    expect(blockedClear.body.message).toBe("Cart is being merged; please retry");

    const unchangedGuestCart = await Cart.findById(guestCart._id);
    expect(unchangedGuestCart.products).toHaveLength(1);
    expect(unchangedGuestCart.products[0].quantity).toBe(2);

    await Cart.updateOne(
      { _id: guestCart._id },
      { $set: { mergeLockExpiresAt: new Date(Date.now() - 1000) } }
    );
    const retryLogin = await loginBuyer(headers);

    expect(retryLogin.status).toBe(200);
    const mergedUserCart = await Cart.findOne({ user: buyer._id });
    expect(mergedUserCart.products).toHaveLength(1);
    expect(mergedUserCart.products[0].quantity).toBe(3);
    expect(mergedUserCart.totalPrice).toBe(3000);
    expect(
      await Cart.countDocuments({ guestId: "guest-merge-active-claim" })
    ).toBe(0);
  });

  it("preserves a concurrent user-cart add while login merges a guest cart", async () => {
    const initialLogin = await loginBuyer();
    const token = initialLogin.body.token;

    await Cart.create({
      guestId: "guest-merge-concurrent-add",
      products: [
        {
          productId: product._id,
          size: "M",
          color: "Red",
          quantity: 2,
        },
      ],
    });
    await Cart.create({
      user: buyer._id,
      products: [
        {
          productId: product._id,
          size: "L",
          color: "Blue",
          quantity: 1,
        },
      ],
    });

    const [loginResponse, addResponse] = await Promise.all([
      loginBuyer({ "x-guest-id": "guest-merge-concurrent-add" }),
      addCartItem(
        itemBody({ size: "L", color: "Blue", quantity: 2 }),
        { Authorization: `Bearer ${token}` }
      ),
    ]);

    expect(loginResponse.status).toBe(200);
    expect(addResponse.status).toBe(200);

    const userCart = await Cart.findOne({ user: buyer._id });
    expect(userCart.products).toHaveLength(2);
    expect(
      userCart.products.find((line) => line.size === "M" && line.color === "Red")
        .quantity
    ).toBe(2);
    expect(
      userCart.products.find(
        (line) => line.size === "L" && line.color === "Blue"
      ).quantity
    ).toBe(3);
    expect(userCart.totalPrice).toBe(5000);
    expect(
      await Cart.countDocuments({ guestId: "guest-merge-concurrent-add" })
    ).toBe(0);
  });
});
