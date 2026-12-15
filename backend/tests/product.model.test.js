import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import Product from "../src/models/product.model.js";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let mongo;

const validProduct = (overrides = {}) => ({
  name: "Stock Shirt",
  description: "Used by low-stock tests.",
  price: 500,
  countInStock: 5,
  sku: `STOCK-${new mongoose.Types.ObjectId()}`,
  category: "Shirts",
  sizes: ["M"],
  colors: ["Red"],
  collections: "Summer",
  images: [{ url: "https://example.com/stock.jpg" }],
  user: new mongoose.Types.ObjectId(),
  ...overrides,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Product.deleteMany({});
});

describe("Product low-stock virtual", () => {
  it.each([1, 3, 5])("marks %i units as low stock", (countInStock) => {
    const product = new Product(validProduct({ countInStock }));

    expect(product.isLowStock).toBe(true);
  });

  it.each([0, 6, 25])(
    "does not mark %i units as low stock",
    (countInStock) => {
      const product = new Product(validProduct({ countInStock }));

      expect(product.isLowStock).toBe(false);
    }
  );

  it("serializes the flag in API-ready JSON", async () => {
    const product = await Product.create(validProduct({ countInStock: 2 }));

    const payload = product.toJSON();

    expect(payload).toMatchObject({
      name: "Stock Shirt",
      countInStock: 2,
      isLowStock: true,
    });
  });

  it("does not persist the derived flag", async () => {
    const product = await Product.create(validProduct({ countInStock: 1 }));

    const raw = await Product.collection.findOne({ _id: product._id });

    expect(raw).not.toHaveProperty("isLowStock");
  });
});
