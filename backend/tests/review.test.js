import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import Review from "../src/models/review.model.js";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let mongo;

const validReview = (overrides = {}) => ({
  product: new mongoose.Types.ObjectId(),
  user: new mongoose.Types.ObjectId(),
  rating: 4,
  comment: "  Great fabric and fit.  ",
  ...overrides,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());
  await Review.init();
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Review.deleteMany({});
});

describe("Review model", () => {
  it("persists a valid review with timestamps", async () => {
    const review = await Review.create(validReview());

    expect(review.rating).toBe(4);
    expect(review.comment).toBe("Great fabric and fit.");
    expect(review.createdAt).toBeInstanceOf(Date);
    expect(review.updatedAt).toBeInstanceOf(Date);
  });

  it("allows a review without a comment", async () => {
    const review = await Review.create({ ...validReview(), comment: undefined });

    expect(review.comment).toBeUndefined();
  });

  it.each([0, 6, -1, 4.5])("rejects the rating %s", async (rating) => {
    const review = new Review(validReview({ rating }));

    await expect(review.validate()).rejects.toThrow();
  });

  it("requires a product and a user", async () => {
    const review = new Review({ rating: 5 });

    const validationError = await review.validate().catch((error) => error);

    expect(validationError).toBeTruthy();
    expect(validationError.errors.product).toBeDefined();
    expect(validationError.errors.user).toBeDefined();
  });

  it("rejects a comment longer than 1000 characters", async () => {
    const review = new Review(validReview({ comment: "a".repeat(1001) }));

    const validationError = await review.validate().catch((error) => error);

    expect(validationError.errors.comment).toBeDefined();
  });

  it("rejects a second review for the same product by the same user", async () => {
    const review = validReview();
    await Review.create(review);

    await expect(
      Review.create({ ...review, rating: 5 })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("allows one user to review different products", async () => {
    const user = new mongoose.Types.ObjectId();

    await Review.create(validReview({ user }));
    const second = await Review.create(
      validReview({ user, product: new mongoose.Types.ObjectId() })
    );

    expect(second._id).toBeDefined();
    expect(await Review.countDocuments({ user })).toBe(2);
  });

  it("allows different users to review the same product", async () => {
    const product = new mongoose.Types.ObjectId();

    await Review.create(validReview({ product }));
    const second = await Review.create(
      validReview({ product, user: new mongoose.Types.ObjectId() })
    );

    expect(second._id).toBeDefined();
    expect(await Review.countDocuments({ product })).toBe(2);
  });
});
