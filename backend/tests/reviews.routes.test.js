import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-reviews-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let Product;
let Review;
let User;

let customer;
let otherCustomer;
let customerToken;
let otherCustomerToken;
let product;
let draftProduct;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const makeProduct = (overrides = {}) => ({
  name: "Review Shirt",
  description: "Used by review route tests.",
  price: 500,
  countInStock: 10,
  sku: `REVIEW-${new mongoose.Types.ObjectId()}`,
  category: "Shirts",
  sizes: ["M"],
  colors: ["Red"],
  collections: "Summer",
  images: [{ url: "https://example.com/review.jpg" }],
  isPublished: true,
  user: customer._id,
  ...overrides,
});

const postReview = (body, { token = customerToken, productId } = {}) => {
  const agent = request(app)
    .post(`/api/products/${productId ?? product._id}/reviews`)
    .send(body);

  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const deleteReview = ({ token = customerToken, productId } = {}) => {
  const agent = request(app).delete(
    `/api/products/${productId ?? product._id}/reviews`
  );

  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const getReviews = (productId = product._id) =>
  request(app).get(`/api/products/${productId}/reviews`);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
  ({ default: Review } = await import("../src/models/review.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  await Review.init();

  customer = await User.create({
    name: "Review Customer",
    email: "review-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);

  otherCustomer = await User.create({
    name: "Other Reviewer",
    email: "other-reviewer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  otherCustomerToken = signToken(otherCustomer);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Review.deleteMany({});
  await Product.deleteMany({});

  product = await Product.create(makeProduct());
  draftProduct = await Product.create(
    makeProduct({ name: "Draft Review Shirt", isPublished: false })
  );
});

describe("GET /api/products/:id/reviews", () => {
  it("returns an empty list without authentication", async () => {
    const response = await getReviews();

    expect(response.status).toBe(200);
    expect(response.body.reviews).toEqual([]);
    expect(response.body.total).toBe(0);
  });

  it("returns 404 for an unknown or malformed product id", async () => {
    const unknown = await getReviews(new mongoose.Types.ObjectId());
    const malformed = await getReviews("not-an-object-id");

    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("Product not found");
  });

  it("hides reviews for unpublished products", async () => {
    await Review.create({
      product: draftProduct._id,
      user: customer._id,
      rating: 5,
    });

    const response = await getReviews(draftProduct._id);

    expect(response.status).toBe(404);
  });

  it("lists reviews newest first with reviewer names only", async () => {
    await Review.create({
      product: product._id,
      user: customer._id,
      rating: 4,
      comment: "Older review",
    });
    await Review.create({
      product: product._id,
      user: otherCustomer._id,
      rating: 5,
      comment: "Newer review",
    });
    await Review.updateOne(
      { product: product._id, user: customer._id },
      { $set: { createdAt: new Date("2026-01-01T10:00:00.000Z") } }
    );
    await Review.updateOne(
      { product: product._id, user: otherCustomer._id },
      { $set: { createdAt: new Date("2026-02-01T10:00:00.000Z") } }
    );

    const response = await getReviews();

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(2);
    expect(response.body.reviews.map((review) => review.comment)).toEqual([
      "Newer review",
      "Older review",
    ]);
    expect(response.body.reviews[0].user.name).toBe("Other Reviewer");
    expect(response.body.reviews[0].user).not.toHaveProperty("email");
  });
});

describe("POST /api/products/:id/reviews", () => {
  it("requires authentication", async () => {
    const response = await postReview({ rating: 5 }, { token: null });

    expect(response.status).toBe(401);
    expect(await Review.countDocuments()).toBe(0);
  });

  it.each([
    ["missing rating", {}, "Rating is required"],
    ["rating below one", { rating: 0 }, "Rating must be between 1 and 5"],
    ["rating above five", { rating: 6 }, "Rating must be between 1 and 5"],
    ["fractional rating", { rating: 4.5 }, "Rating must be a whole number"],
    ["non-numeric rating", { rating: "5" }, "Rating must be a number"],
  ])("rejects a %s", async (_label, body, message) => {
    const response = await postReview(body);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.details).toEqual(
      expect.arrayContaining([{ field: "rating", message }])
    );
  });

  it("rejects comments longer than 1000 characters", async () => {
    const response = await postReview({
      rating: 5,
      comment: "a".repeat(1001),
    });

    expect(response.status).toBe(400);
    expect(response.body.details).toEqual(
      expect.arrayContaining([
        {
          field: "comment",
          message: "Review comment cannot exceed 1000 characters",
        },
      ])
    );
  });

  it("rejects unknown and unpublished products", async () => {
    const unknown = await postReview(
      { rating: 4 },
      { productId: new mongoose.Types.ObjectId() }
    );
    const draft = await postReview({ rating: 4 }, { productId: draftProduct._id });

    expect(unknown.status).toBe(404);
    expect(draft.status).toBe(404);
  });

  it("creates a trimmed review and updates the product summary", async () => {
    const response = await postReview({
      rating: 4,
      comment: "  Solid everyday shirt.  ",
    });

    expect(response.status).toBe(201);
    expect(response.body.review.comment).toBe("Solid everyday shirt.");

    const updated = await Product.findById(product._id);
    expect(updated.rating).toBe(4);
    expect(updated.numReviews).toBe(1);
  });

  it("stores an empty comment as undefined", async () => {
    const response = await postReview({ rating: 5, comment: "   " });

    expect(response.status).toBe(201);
    expect(response.body.review.comment).toBeUndefined();
  });

  it("updates the caller's existing review instead of creating another", async () => {
    await postReview({ rating: 2, comment: "Not for me" });

    const response = await postReview({ rating: 5, comment: "Changed my mind" });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Review updated successfully");
    expect(await Review.countDocuments({ product: product._id })).toBe(1);

    const updated = await Product.findById(product._id);
    expect(updated.rating).toBe(5);
    expect(updated.numReviews).toBe(1);
  });

  it("averages reviews across users to one decimal place", async () => {
    await postReview({ rating: 5 });
    await postReview({ rating: 4 }, { token: otherCustomerToken });

    const response = await getReviews();

    expect(response.body.total).toBe(2);
    const updated = await Product.findById(product._id);
    expect(updated.rating).toBe(4.5);
    expect(updated.numReviews).toBe(2);
  });
});

describe("DELETE /api/products/:id/reviews", () => {
  it("requires authentication", async () => {
    await postReview({ rating: 5 });

    const response = await deleteReview({ token: null });

    expect(response.status).toBe(401);
    expect(await Review.countDocuments()).toBe(1);
  });

  it("returns 404 when the caller has no review", async () => {
    await postReview({ rating: 5 });

    const response = await deleteReview({ token: otherCustomerToken });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Review not found");
    expect(await Review.countDocuments()).toBe(1);
  });

  it("deletes the caller's review and recomputes the summary", async () => {
    await postReview({ rating: 5 });
    await postReview({ rating: 3 }, { token: otherCustomerToken });

    const response = await deleteReview();

    expect(response.status).toBe(200);
    expect(response.body.product).toMatchObject({ rating: 3, numReviews: 1 });
    expect(await Review.countDocuments({ product: product._id })).toBe(1);
    expect(
      await Review.countDocuments({ product: product._id, user: customer._id })
    ).toBe(0);

    const updated = await Product.findById(product._id);
    expect(updated.rating).toBe(3);
    expect(updated.numReviews).toBe(1);
  });

  it("resets the summary when the last review is removed", async () => {
    await postReview({ rating: 5 });

    const response = await deleteReview();

    expect(response.status).toBe(200);
    expect(response.body.product).toMatchObject({ rating: 0, numReviews: 0 });

    const updated = await Product.findById(product._id);
    expect(updated.rating).toBe(0);
    expect(updated.numReviews).toBe(0);
  });
});
