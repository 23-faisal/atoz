import { describe, expect, it } from "vitest";

import AuditLog from "../src/models/auditLog.model.js";
import Cart from "../src/models/cart.model.js";
import Coupon from "../src/models/coupon.model.js";
import Order from "../src/models/order.model.js";
import Product from "../src/models/product.model.js";
import Review from "../src/models/review.model.js";
import User from "../src/models/user.model.js";
import Wishlist from "../src/models/wishlist.model.js";

const expectIndex = (model, keys, options = {}) => {
  const entry = model.schema
    .indexes()
    .find(([indexKeys]) => JSON.stringify(indexKeys) === JSON.stringify(keys));

  expect(
    entry,
    `expected ${model.modelName} to declare index ${JSON.stringify(keys)}`
  ).toBeDefined();
  expect(entry[1]).toMatchObject(options);
};

describe("schema indexes for hot query paths", () => {
  it("declares product storefront and admin listing indexes", () => {
    expectIndex(Product, { sku: 1 }, { unique: true });
    expectIndex(Product, { isPublished: 1, _id: 1 });
    expectIndex(Product, { isPublished: 1, createdAt: -1 });
    expectIndex(Product, { isPublished: 1, price: 1 });
    expectIndex(Product, { isPublished: 1, rating: -1 });
    expectIndex(Product, { isPublished: 1, category: 1, gender: 1 });
    expectIndex(Product, { createdAt: -1 });
  });

  it("declares order history, admin listing, and payment lookup indexes", () => {
    expectIndex(Order, { user: 1, createdAt: -1, _id: -1 });
    expectIndex(Order, { createdAt: -1, _id: -1 });
    expectIndex(
      Order,
      { "payment.transactionId": 1 },
      { sparse: true }
    );
    expectIndex(Order, { status: 1 });
  });

  it("declares user listing and refresh-token lookup indexes", () => {
    expectIndex(User, { email: 1 }, { unique: true });
    expectIndex(User, { createdAt: -1, _id: -1 });
    expectIndex(User, { role: 1, createdAt: -1, _id: -1 });
    expectIndex(
      User,
      { "refreshTokens.tokenHash": 1 },
      { sparse: true }
    );
    expectIndex(
      User,
      { emailVerificationTokenHash: 1 },
      { sparse: true }
    );
    expectIndex(
      User,
      { passwordResetTokenHash: 1 },
      { sparse: true }
    );
  });

  it("declares cart owner lookup indexes", () => {
    expectIndex(Cart, { user: 1 }, { sparse: true, unique: true });
    expectIndex(Cart, { guestId: 1 }, { sparse: true, unique: true });
  });

  it("declares coupon, review, wishlist, and audit log indexes", () => {
    expectIndex(Coupon, { code: 1 }, { unique: true });
    expectIndex(Coupon, { createdAt: -1, _id: -1 });
    expectIndex(Coupon, { isActive: 1, createdAt: -1, _id: -1 });

    expectIndex(Review, { product: 1, user: 1 }, { unique: true });
    expectIndex(Review, { product: 1, createdAt: -1, _id: -1 });

    expectIndex(Wishlist, { user: 1 }, { unique: true });

    expectIndex(AuditLog, { createdAt: -1, _id: -1 });
    expectIndex(AuditLog, { admin: 1, createdAt: -1, _id: -1 });
  });
});
