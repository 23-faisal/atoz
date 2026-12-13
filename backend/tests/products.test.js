import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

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
let Product;

const ownerId = new mongoose.Types.ObjectId();

const seedProducts = [
  {
    name: "Summer Linen Shirt",
    description: "Lightweight shirt for warm days.",
    price: 1200,
    countInStock: 10,
    sku: "TEST-SUMMER-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["S", "M"],
    colors: ["Red", "White"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: true,
    user: ownerId,
  },
  {
    name: "Winter Wool Coat",
    description: "Warm coat for cold days.",
    price: 4500,
    countInStock: 4,
    sku: "TEST-WINTER-COAT",
    category: "Outerwear",
    brand: "AtoZ",
    sizes: ["L", "XL"],
    colors: ["Black"],
    collections: "Winter",
    material: "Wool",
    gender: "Women",
    isPublished: true,
    user: ownerId,
  },
  {
    name: "Classic Cotton Tee",
    description: "Everyday cotton t-shirt.",
    price: 600,
    countInStock: 25,
    sku: "TEST-CLASSIC-TEE",
    category: "T-Shirts",
    brand: "AtoZ",
    sizes: ["M", "L"],
    colors: ["Blue", "Red"],
    collections: "Essentials",
    material: "Cotton",
    gender: "Unisex",
    isPublished: true,
    user: ownerId,
  },
];

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Product } = await import("../src/models/product.model.js"));
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Product.deleteMany({});
  await Product.create(seedProducts);
});

const getProducts = (query = "") =>
  request(app).get(`/api/products/all-products${query}`);

describe("GET /api/products/all-products filters", () => {
  it("filters by collection using the plural model field", async () => {
    const response = await getProducts("?collection=Summer");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(1);
    expect(response.body.products[0].name).toBe("Summer Linen Shirt");
  });

  it("filters by size", async () => {
    const response = await getProducts("?size=M");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(2);
    expect(response.body.products.map((product) => product.name).sort()).toEqual(
      ["Classic Cotton Tee", "Summer Linen Shirt"]
    );
  });

  it("filters by color", async () => {
    const response = await getProducts("?color=Red");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(2);
    expect(response.body.products.map((product) => product.name).sort()).toEqual(
      ["Classic Cotton Tee", "Summer Linen Shirt"]
    );
  });

  it("combines collection, size, and color filters", async () => {
    const response = await getProducts(
      "?collection=Summer&size=M&color=Red"
    );

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(1);
    expect(response.body.products[0].name).toBe("Summer Linen Shirt");
  });

  it("treats 'all' as a bypass for every filter", async () => {
    const response = await getProducts(
      "?collection=all&size=all&color=all"
    );

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(seedProducts.length);
  });

  it("returns no products when a filter matches nothing", async () => {
    const response = await getProducts("?collection=Autumn");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(0);
  });
});

describe("GET /api/products/:id", () => {
  it("returns the product for a valid id", async () => {
    const product = await Product.findOne({ sku: "TEST-SUMMER-SHIRT" });

    const response = await request(app).get(`/api/products/${product._id}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.product.name).toBe("Summer Linen Shirt");
  });

  it("returns exactly one 404 for an unknown id", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app).get(`/api/products/${unknownId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Product not found",
    });
  });
});

describe("GET /api/products/similar-product/:id", () => {
  it("returns related products and excludes the current product", async () => {
    const product = await Product.findOne({ sku: "TEST-SUMMER-SHIRT" });
    await Product.create({
      name: "Summer Linen Shirt Slim",
      description: "Slim-fit version of the linen shirt.",
      price: 1300,
      countInStock: 8,
      sku: "TEST-SUMMER-SHIRT-SLIM",
      category: product.category,
      brand: product.brand,
      sizes: ["S", "M"],
      colors: ["Red"],
      collections: product.collections,
      gender: product.gender,
      isPublished: true,
      user: ownerId,
    });

    const response = await request(app).get(
      `/api/products/similar-product/${product._id}`
    );

    expect(response.status).toBe(200);
    expect(response.body.similarProduct).toHaveLength(1);
    expect(response.body.similarProduct[0].name).toBe(
      "Summer Linen Shirt Slim"
    );
    expect(
      response.body.similarProduct.some(
        (item) => item._id === product._id.toString()
      )
    ).toBe(false);
  });

  it("returns at most four related products", async () => {
    const product = await Product.findOne({ sku: "TEST-WINTER-COAT" });

    await Product.create(
      Array.from({ length: 5 }, (_, index) => ({
        name: `Winter Coat Variant ${index + 1}`,
        description: "Related winter coat.",
        price: 4000 + index,
        countInStock: 2,
        sku: `TEST-WINTER-COAT-VARIANT-${index + 1}`,
        category: product.category,
        brand: product.brand,
        sizes: ["L"],
        colors: ["Black"],
        collections: product.collections,
        gender: product.gender,
        isPublished: true,
        user: ownerId,
      }))
    );

    const response = await request(app).get(
      `/api/products/similar-product/${product._id}`
    );

    expect(response.status).toBe(200);
    expect(response.body.similarProduct).toHaveLength(4);
  });

  it("returns exactly one 404 for an unknown id", async () => {
    const unknownId = new mongoose.Types.ObjectId();

    const response = await request(app).get(
      `/api/products/similar-product/${unknownId}`
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Product not found",
    });
  });
});
