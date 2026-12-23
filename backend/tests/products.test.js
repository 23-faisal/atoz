import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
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
let Product;
let Order;
let User;
let adminToken;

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
  ({ default: Order } = await import("../src/models/order.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  const admin = await User.create({
    name: "Test Admin",
    email: "admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = jwt.sign(
    { _id: admin._id, role: admin.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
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

const getFacets = (query = "") =>
  request(app).get(`/api/products/facets${query}`);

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

  it("filters by material", async () => {
    const response = await getProducts("?material=Wool,Cotton");

    expect(response.status).toBe(200);
    expect(response.body.products.map((product) => product.name).sort()).toEqual(
      ["Classic Cotton Tee", "Winter Wool Coat"]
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

  it("filters featured products and excludes featured drafts", async () => {
    await Product.updateOne(
      { sku: "TEST-SUMMER-SHIRT" },
      { isFeatured: true }
    );
    await Product.create({
      name: "Draft Featured Shirt",
      description: "A featured draft that must stay hidden.",
      price: 900,
      countInStock: 3,
      sku: "TEST-FEATURED-DRAFT",
      category: "Shirts",
      sizes: ["M"],
      colors: ["White"],
      collections: "Summer",
      gender: "Men",
      isPublished: false,
      isFeatured: true,
      user: ownerId,
    });

    const response = await getProducts("?featured=true");

    expect(response.status).toBe(200);
    expect(response.body.products.map((product) => product.name)).toEqual([
      "Summer Linen Shirt",
    ]);
  });

  it("treats regex metacharacters in search literally", async () => {
    const wildcard = await getProducts("?search=.*");
    const brokenPattern = await getProducts("?search=[");

    expect(wildcard.status).toBe(200);
    expect(wildcard.body.products).toHaveLength(0);
    expect(brokenPattern.status).toBe(200);
    expect(brokenPattern.body.products).toHaveLength(0);

    await Product.create({
      name: "C++ Special Tee",
      description: "Has regex characters in its name.",
      price: 900,
      countInStock: 5,
      sku: "TEST-SPECIAL-TEE",
      category: "T-Shirts",
      brand: "AtoZ",
      sizes: ["M"],
      colors: ["Blue"],
      collections: "Essentials",
      material: "Cotton",
      gender: "Unisex",
      isPublished: true,
      user: ownerId,
    });

    const literal = await getProducts("?search=C%2B%2B");

    expect(literal.status).toBe(200);
    expect(literal.body.products).toHaveLength(1);
    expect(literal.body.products[0].name).toBe("C++ Special Tee");
  });

  it("filters by inclusive minimum and maximum price", async () => {
    const response = await getProducts("?minPrice=1200&maxPrice=4500");
    const minOnly = await getProducts("?minPrice=2000");

    expect(response.status).toBe(200);
    expect(response.body.products.map((product) => product.name).sort()).toEqual(
      ["Summer Linen Shirt", "Winter Wool Coat"]
    );
    expect(minOnly.body.products).toHaveLength(1);
    expect(minOnly.body.products[0].name).toBe("Winter Wool Coat");
  });

  it("rejects malformed or negative price filters", async () => {
    const cases = [
      ["?minPrice=abc", "minPrice must be a non-negative number"],
      ["?minPrice=-5", "minPrice must be a non-negative number"],
      ["?maxPrice=cheap", "maxPrice must be a non-negative number"],
      ["?minPrice=2000&maxPrice=1000", "minPrice cannot be greater than maxPrice"],
    ];

    for (const [query, message] of cases) {
      const response = await getProducts(query);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe(message);
    }
  });
});

describe("GET /api/products/facets", () => {
  it("returns published option counts for every sidebar facet", async () => {
    const response = await getFacets();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: "Product facets fetched successfully",
      facets: {
        categories: [
          { value: "Outerwear", count: 1 },
          { value: "Shirts", count: 1 },
          { value: "T-Shirts", count: 1 },
        ],
        genders: [
          { value: "Men", count: 1 },
          { value: "Unisex", count: 1 },
          { value: "Women", count: 1 },
        ],
        colors: [
          { value: "Black", count: 1 },
          { value: "Blue", count: 1 },
          { value: "Red", count: 2 },
          { value: "White", count: 1 },
        ],
        sizes: [
          { value: "L", count: 2 },
          { value: "M", count: 2 },
          { value: "S", count: 1 },
          { value: "XL", count: 1 },
        ],
        brands: [{ value: "AtoZ", count: 3 }],
        materials: [
          { value: "Cotton", count: 1 },
          { value: "Linen", count: 1 },
          { value: "Wool", count: 1 },
        ],
      },
    });
  });

  it("ignores a facet's own filter while applying the others", async () => {
    const response = await getFacets("?gender=Men");

    expect(response.status).toBe(200);
    expect(response.body.facets.categories).toEqual([
      { value: "Shirts", count: 1 },
    ]);
    expect(response.body.facets.genders).toEqual([
      { value: "Men", count: 1 },
      { value: "Unisex", count: 1 },
      { value: "Women", count: 1 },
    ]);
    expect(response.body.facets.colors).toEqual([
      { value: "Red", count: 1 },
      { value: "White", count: 1 },
    ]);
    expect(response.body.facets.sizes).toEqual([
      { value: "M", count: 1 },
      { value: "S", count: 1 },
    ]);
    expect(response.body.facets.brands).toEqual([
      { value: "AtoZ", count: 1 },
    ]);
    expect(response.body.facets.materials).toEqual([
      { value: "Linen", count: 1 },
    ]);
  });

  it("returns empty facets when the other filters match no products", async () => {
    const response = await getFacets("?category=Shirts&gender=Women");

    expect(response.status).toBe(200);
    expect(response.body.facets.categories).toEqual([
      { value: "Outerwear", count: 1 },
    ]);
    expect(response.body.facets.genders).toEqual([
      { value: "Men", count: 1 },
    ]);
    expect(response.body.facets.colors).toEqual([]);
    expect(response.body.facets.sizes).toEqual([]);
    expect(response.body.facets.brands).toEqual([]);
    expect(response.body.facets.materials).toEqual([]);
  });

  it("honours collection, search, and price filters", async () => {
    const collection = await getFacets("?collection=Summer");
    const searched = await getFacets("?search=Cotton");
    const priced = await getFacets("?maxPrice=1000");

    expect(collection.body.facets).toMatchObject({
      categories: [{ value: "Shirts", count: 1 }],
      genders: [{ value: "Men", count: 1 }],
      colors: [
        { value: "Red", count: 1 },
        { value: "White", count: 1 },
      ],
      materials: [{ value: "Linen", count: 1 }],
    });
    expect(searched.body.facets).toMatchObject({
      categories: [{ value: "T-Shirts", count: 1 }],
      genders: [{ value: "Unisex", count: 1 }],
      materials: [{ value: "Cotton", count: 1 }],
    });
    expect(priced.body.facets).toMatchObject({
      categories: [{ value: "T-Shirts", count: 1 }],
      genders: [{ value: "Unisex", count: 1 }],
      colors: [
        { value: "Blue", count: 1 },
        { value: "Red", count: 1 },
      ],
      sizes: [
        { value: "L", count: 1 },
        { value: "M", count: 1 },
      ],
      brands: [{ value: "AtoZ", count: 1 }],
      materials: [{ value: "Cotton", count: 1 }],
    });
  });

  it("rejects malformed price bounds with the catalogue validation error", async () => {
    const negative = await getFacets("?minPrice=-1");
    const inverted = await getFacets("?minPrice=2000&maxPrice=1000");

    expect(negative.status).toBe(400);
    expect(negative.body.message).toBe(
      "minPrice must be a non-negative number"
    );
    expect(inverted.status).toBe(400);
    expect(inverted.body.message).toBe(
      "minPrice cannot be greater than maxPrice"
    );
  });

  it("returns a safe 500 when aggregation fails", async () => {
    const aggregateSpy = vi
      .spyOn(Product, "aggregate")
      .mockRejectedValue(new Error("database exploded"));

    try {
      const response = await getFacets();

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Internal Server Error");
    } finally {
      aggregateSpy.mockRestore();
    }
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

  it("returns 404 for a malformed id", async () => {
    const response = await request(app).get("/api/products/not-an-id");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Product not found",
    });
  });

  it("exposes the derived low-stock flag", async () => {
    const product = await Product.findOne({ sku: "TEST-SUMMER-SHIRT" });
    await Product.updateOne(
      { _id: product._id },
      { $set: { countInStock: 2 } }
    );

    const response = await request(app).get(`/api/products/${product._id}`);

    expect(response.body.product).toMatchObject({
      countInStock: 2,
      isLowStock: true,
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

  it("returns 404 for a malformed id", async () => {
    const response = await request(app).get(
      "/api/products/similar-product/not-an-id"
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Product not found",
    });
  });
});

describe("Error handling", () => {
  it("returns 400 with field details for an invalid product payload", async () => {
    const response = await request(app)
      .post("/api/products/create-product")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Incomplete product" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Validation failed");
    expect(Array.isArray(response.body.details)).toBe(true);
    expect(response.body.details.map((detail) => detail.field)).toEqual(
      expect.arrayContaining([
        "description",
        "price",
        "countInStock",
        "category",
        "sku",
        "sizes",
        "colors",
        "collections",
        "images",
      ])
    );
  });

  it.each([
    [
      "an invalid email",
      { name: "Bad Email", email: "not-an-email", password: "secret123" },
      "Validation failed",
      "email",
    ],
    [
      "missing required fields",
      { email: "missing@example.com", password: "secret123" },
      "Validation failed",
      "name",
    ],
  ])(
    "returns 400 for %s",
    async (_label, payload, expectedMessage, field) => {
      const response = await request(app)
        .post("/api/users/register")
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe(expectedMessage);

      if (field) {
        expect(response.body.details).toEqual(
          expect.arrayContaining([expect.objectContaining({ field })])
        );
      }
    }
  );

  it("keeps unexpected server errors as 500", async () => {
    const findSpy = vi.spyOn(Product, "find").mockImplementation(() => {
      throw new Error("database exploded");
    });

    try {
      const response = await request(app).get("/api/products/all-products");

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Internal Server Error");
    } finally {
      findSpy.mockRestore();
    }
  });
});

describe("public reads hide unpublished products", () => {
  const draft = {
    name: "Secret Draft Shirt",
    description: "Not ready for customers yet.",
    price: 999,
    countInStock: 5,
    sku: "TEST-DRAFT-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    isPublished: false,
    user: ownerId,
  };

  beforeEach(async () => {
    await Product.create(draft);
  });

  it("omits drafts from the public product list", async () => {
    const response = await getProducts("?collection=all&size=all&color=all");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(seedProducts.length);
    expect(response.body.products.map((product) => product.name)).not.toContain(
      draft.name
    );
  });

  it("omits drafts from search results", async () => {
    const response = await getProducts("?search=Secret");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(0);
  });

  it("returns 404 for an unpublished product's detail page", async () => {
    const created = await Product.findOne({ sku: draft.sku });

    const response = await request(app).get(`/api/products/${created._id}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("omits drafts from public facet counts", async () => {
    await Product.create({
      name: "Draft Facet Shirt",
      description: "Should not appear in facets.",
      price: 100,
      countInStock: 1,
      sku: "TEST-FACET-DRAFT",
      category: "DraftCategory",
      brand: "DraftBrand",
      sizes: ["XXXL"],
      colors: ["Magenta"],
      collections: "Summer",
      material: "Linen",
      gender: "Men",
      isPublished: false,
      user: ownerId,
    });

    const response = await getFacets();

    expect(response.status).toBe(200);
    expect(
      response.body.facets.categories.map(({ value }) => value)
    ).not.toContain("DraftCategory");
    expect(response.body.facets.genders).toContainEqual({
      value: "Men",
      count: 1,
    });
    expect(
      response.body.facets.colors.map(({ value }) => value)
    ).not.toContain("Magenta");
    expect(
      response.body.facets.sizes.map(({ value }) => value)
    ).not.toContain("XXXL");
    expect(response.body.facets.brands).toEqual([
      { value: "AtoZ", count: 3 },
    ]);
    expect(response.body.facets.materials).toEqual([
      { value: "Cotton", count: 1 },
      { value: "Linen", count: 1 },
      { value: "Wool", count: 1 },
    ]);
  });

  it("omits drafts from new arrivals and best sellers", async () => {
    const [newArrivals, bestSellers] = await Promise.all([
      request(app).get("/api/products/new-arrivals"),
      request(app).get("/api/products/best-seller"),
    ]);

    expect(newArrivals.status).toBe(200);
    expect(
      newArrivals.body.newArrivals.map((product) => product.name)
    ).not.toContain(draft.name);

    expect(bestSellers.status).toBe(200);
    expect(
      bestSellers.body.bestSellerProduct.map((product) => product.name)
    ).not.toContain(draft.name);
  });

  it("returns at most nine new arrivals", async () => {
    await Product.create(
      Array.from({ length: 10 }, (_, index) => ({
        name: `Fresh Arrival ${index + 1}`,
        description: "Fresh product.",
        price: 1000 + index,
        countInStock: 3,
        sku: `TEST-FRESH-ARRIVAL-${index + 1}`,
        category: "Shirts",
        sizes: ["M"],
        colors: ["Blue"],
        collections: "Summer",
        gender: "Unisex",
        isPublished: true,
        user: ownerId,
      }))
    );

    const response = await request(app).get("/api/products/new-arrivals");

    expect(response.status).toBe(200);
    expect(response.body.newArrivals).toHaveLength(9);
  });

  it("omits drafts from similar products", async () => {
    const product = await Product.findOne({ sku: "TEST-SUMMER-SHIRT" });

    const response = await request(app).get(
      `/api/products/similar-product/${product._id}`
    );

    expect(response.status).toBe(200);
    expect(
      response.body.similarProduct.map((item) => item.name)
    ).not.toContain(draft.name);
  });
});

describe("GET /api/products/best-seller", () => {
  const shippingAddress = {
    fullName: "Best Seller Buyer",
    phone: "01700000000",
    address: "1 Main Street",
    city: "Dhaka",
  };

  const createOrder = (status, items) =>
    Order.create({
      user: ownerId,
      items,
      shippingAddress,
      status,
    });

  const orderItem = (product, quantity) => ({
    productId: product._id,
    name: product.name,
    price: product.price,
    quantity,
  });

  beforeEach(async () => {
    await Order.deleteMany({});
  });

  it("ranks published products by non-cancelled units sold", async () => {
    const shirt = await Product.findOne({ sku: "TEST-SUMMER-SHIRT" });
    const coat = await Product.findOne({ sku: "TEST-WINTER-COAT" });
    const tee = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });

    await createOrder("delivered", [
      orderItem(shirt, 5),
      orderItem(coat, 2),
    ]);
    await createOrder("pending", [orderItem(coat, 4)]);
    await createOrder("cancelled", [orderItem(tee, 100)]);

    const response = await request(app).get("/api/products/best-seller");

    expect(response.status).toBe(200);
    expect(
      response.body.bestSellerProduct.map((product) => product.name)
    ).toEqual([coat.name, shirt.name, tee.name]);
  });

  it("breaks ties in units sold by rating", async () => {
    const shirt = await Product.findOne({ sku: "TEST-SUMMER-SHIRT" });
    const coat = await Product.findOne({ sku: "TEST-WINTER-COAT" });
    const tee = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });

    await Product.updateOne({ _id: shirt._id }, { rating: 4.5 });
    await Product.updateOne({ _id: coat._id }, { rating: 4.9 });
    await Product.updateOne({ _id: tee._id }, { rating: 4.1 });

    await createOrder("processing", [
      orderItem(shirt, 2),
      orderItem(coat, 2),
      orderItem(tee, 2),
    ]);

    const response = await request(app).get("/api/products/best-seller");

    expect(response.status).toBe(200);
    expect(
      response.body.bestSellerProduct.map((product) => product.name)
    ).toEqual([coat.name, shirt.name, tee.name]);
  });

  it("returns at most nine best sellers", async () => {
    await Product.create(
      Array.from({ length: 8 }, (_, index) => ({
        name: `Extra Published Product ${index + 1}`,
        description: "Extra product.",
        price: 800 + index,
        countInStock: 5,
        sku: `TEST-EXTRA-PRODUCT-${index + 1}`,
        category: "Shirts",
        sizes: ["M"],
        colors: ["Green"],
        collections: "Summer",
        gender: "Men",
        isPublished: true,
        rating: 5 - index * 0.1,
        user: ownerId,
      }))
    );

    const response = await request(app).get("/api/products/best-seller");

    expect(response.status).toBe(200);
    expect(response.body.bestSellerProduct).toHaveLength(9);
  });
});

describe("product list pagination", () => {
  it("applies safe defaults and returns pagination metadata", async () => {
    const response = await getProducts();

    expect(response.status).toBe(200);
    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(20);
    expect(response.body.total).toBe(seedProducts.length);
    expect(response.body.totalPages).toBe(1);
    expect(response.body.products).toHaveLength(seedProducts.length);
  });

  it("slices results for a custom page", async () => {
    const firstPage = await getProducts("?pageSize=2&page=1");
    const secondPage = await getProducts("?pageSize=2&page=2");

    expect(firstPage.body.products).toHaveLength(2);
    expect(secondPage.body.products).toHaveLength(1);
    expect(firstPage.body.total).toBe(3);
    expect(firstPage.body.totalPages).toBe(2);

    const ids = [
      ...firstPage.body.products.map((product) => product._id),
      ...secondPage.body.products.map((product) => product._id),
    ];

    expect(new Set(ids).size).toBe(3);
  });

  it("returns an empty page past the last one", async () => {
    const response = await getProducts("?pageSize=2&page=5");

    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(0);
    expect(response.body.total).toBe(3);
    expect(response.body.totalPages).toBe(2);
  });

  it("caps an oversized page size", async () => {
    const oversized = await getProducts("?pageSize=5000");
    const legacyLimit = await getProducts("?limit=5000");

    expect(oversized.body.pageSize).toBe(100);
    expect(legacyLimit.body.pageSize).toBe(100);
  });

  it("still honours the legacy limit parameter", async () => {
    const response = await getProducts("?limit=1");

    expect(response.body.pageSize).toBe(1);
    expect(response.body.totalPages).toBe(3);
    expect(response.body.products).toHaveLength(1);
  });

  it("falls back to defaults for invalid pagination values", async () => {
    const response = await getProducts("?page=abc&pageSize=-5");

    expect(response.status).toBe(200);
    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(20);
    expect(response.body.products).toHaveLength(3);
  });

  it("counts only published products in the pagination metadata", async () => {
    await Product.create({
      name: "Hidden Draft",
      description: "Not visible.",
      price: 100,
      countInStock: 1,
      sku: "TEST-PAGINATION-DRAFT",
      category: "Shirts",
      brand: "AtoZ",
      sizes: ["M"],
      colors: ["Red"],
      collections: "Summer",
      material: "Linen",
      gender: "Men",
      isPublished: false,
      user: ownerId,
    });

    const response = await getProducts("?pageSize=2");

    expect(response.body.total).toBe(seedProducts.length);
  });
});

describe("Duplicate SKU conflicts", () => {
  const duplicatePayload = {
    name: "Duplicate Shirt",
    description: "Tries to reuse an existing SKU.",
    price: 1000,
    countInStock: 2,
    category: "Shirts",
    sku: "TEST-SUMMER-SHIRT",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    images: [{ url: "https://example.com/duplicate.jpg" }],
  };

  it("returns 409 when creating a product with an existing SKU", async () => {
    const response = await request(app)
      .post("/api/products/create-product")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(duplicatePayload);

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "A record with this sku already exists"
    );
    expect(response.body.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "sku" })])
    );
    expect(await Product.countDocuments({ sku: duplicatePayload.sku })).toBe(1);
  });

  it("returns 409 when editing a product to an existing SKU", async () => {
    const existing = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });

    const response = await request(app)
      .put(`/api/products/edit-product/${existing._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...duplicatePayload, name: "Edited Tee" });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "A record with this sku already exists"
    );
    expect((await Product.findById(existing._id)).sku).toBe(
      "TEST-CLASSIC-TEE"
    );
  });
});

describe("Product payload validation and SEO metadata", () => {
  const productPayload = (overrides = {}) => ({
    name: "Meta Linen Shirt",
    description: "Shirt used to verify metadata persistence.",
    price: 1800,
    discountPrice: 1500,
    countInStock: 7,
    sku: "TEST-META-SHIRT",
    category: "Shirts",
    brand: "AtoZ",
    sizes: ["M"],
    colors: ["Red"],
    collections: "Summer",
    material: "Linen",
    gender: "Men",
    images: [{ url: "https://example.com/meta-shirt.jpg" }],
    isPublished: true,
    metaTitle: "  Linen Shirt | AtoZ  ",
    metaDescription: "  Breathable linen shirt for summer.  ",
    metaKeywords: "  linen, summer shirt  ",
    ...overrides,
  });

  const createProduct = (payload, token = adminToken) =>
    request(app)
      .post("/api/products/create-product")
      .set("Authorization", `Bearer ${token}`)
      .send(payload);

  it("persists trimmed SEO metadata and ignores a client-supplied owner", async () => {
    const spoofedOwner = new mongoose.Types.ObjectId();
    const admin = await User.findOne({ email: "admin@atoz.com" });

    const response = await createProduct(
      productPayload({
        name: "  Meta Linen Shirt  ",
        sku: "  TEST-META-SHIRT  ",
        user: spoofedOwner.toString(),
      })
    );

    expect(response.status).toBe(201);
    expect(response.body.product).toMatchObject({
      name: "Meta Linen Shirt",
      sku: "TEST-META-SHIRT",
      price: 1800,
      discountPrice: 1500,
      metaTitle: "Linen Shirt | AtoZ",
      metaDescription: "Breathable linen shirt for summer.",
      metaKeywords: "linen, summer shirt",
    });
    expect(String(response.body.product.user)).toBe(String(admin._id));
  });

  it("updates SEO metadata through the full edit payload", async () => {
    const product = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });

    const response = await request(app)
      .put(`/api/products/edit-product/${product._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(
        productPayload({
          name: "Updated Meta Tee",
          sku: "TEST-CLASSIC-TEE",
          discountPrice: 550,
          metaTitle: "Updated cotton tee",
          metaDescription: "Soft everyday cotton tee.",
          metaKeywords: "cotton, tee",
        })
      );

    expect(response.status).toBe(200);
    expect(response.body.product).toMatchObject({
      name: "Updated Meta Tee",
      metaTitle: "Updated cotton tee",
      metaDescription: "Soft everyday cotton tee.",
      metaKeywords: "cotton, tee",
    });

    const stored = await Product.findById(product._id);
    expect(stored.metaTitle).toBe("Updated cotton tee");
    expect(stored.metaKeywords).toBe("cotton, tee");
  });

  it.each([
    [
      "a non-positive price",
      { price: 0 },
      "price",
      "Price must be greater than 0",
    ],
    [
      "a non-positive discount price",
      { discountPrice: 0 },
      "discountPrice",
      "Discount price must be greater than 0",
    ],
    [
      "a discount greater than the price",
      { discountPrice: 1900 },
      "discountPrice",
      "Discount price cannot be greater than price",
    ],
    [
      "a fractional stock count",
      { countInStock: 1.5 },
      "countInStock",
      "Count must be a whole number",
    ],
    [
      "a blank size entry",
      { sizes: ["  "] },
      "sizes.0",
      "size cannot be empty",
    ],
    [
      "an empty color list",
      { colors: [] },
      "colors",
      "At least one color is required",
    ],
  ])(
    "rejects %s",
    async (_label, overrides, field, message) => {
      const response = await createProduct(productPayload(overrides));

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation failed");
      expect(response.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field, message }),
        ])
      );
    }
  );
});

describe("PUT /api/products/edit-product/:id", () => {
  const updatePayload = (overrides = {}) => ({
    name: "Updated Cotton Tee",
    description: "Updated description for the tee.",
    price: 650,
    countInStock: 18,
    sku: "TEST-CLASSIC-TEE",
    category: "T-Shirts",
    brand: "AtoZ",
    sizes: ["M", "L"],
    colors: ["Blue"],
    collections: "Essentials",
    material: "Cotton",
    gender: "Unisex",
    images: [{ url: "https://example.com/updated-tee.jpg" }],
    isPublished: true,
    ...overrides,
  });

  it("updates the product without changing its owner", async () => {
    const product = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });
    const originalOwner = String(product.user);

    const response = await request(app)
      .put(`/api/products/edit-product/${product._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(updatePayload());

    expect(response.status).toBe(200);
    expect(response.body.product.name).toBe("Updated Cotton Tee");
    expect(response.body.product.price).toBe(650);
    expect(String(response.body.product.user)).toBe(originalOwner);

    const stored = await Product.findById(product._id);
    expect(String(stored.user)).toBe(originalOwner);
  });

  it("returns 404 for an unknown product", async () => {
    const response = await request(app)
      .put(`/api/products/edit-product/${new mongoose.Types.ObjectId()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(updatePayload());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("returns 404 for a malformed product id", async () => {
    const response = await request(app)
      .put("/api/products/edit-product/not-an-id")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(updatePayload());

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Product not found");
  });
});

describe("DELETE /api/products/delete-product/:id", () => {
  const deleteProduct = (productId, token = adminToken) => {
    const agent = request(app).delete(
      `/api/products/delete-product/${productId}`
    );
    return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
  };

  it("requires authentication", async () => {
    const product = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });

    const response = await deleteProduct(product._id, null);

    expect(response.status).toBe(401);
    expect(await Product.findById(product._id)).not.toBeNull();
  });

  it("returns 404 for an unknown product", async () => {
    const response = await deleteProduct(new mongoose.Types.ObjectId());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Product not found");
  });

  it("returns 404 for a malformed product id", async () => {
    const response = await deleteProduct("not-an-id");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Product not found");
  });

  it("deletes the product and leaves the rest of the catalogue intact", async () => {
    const product = await Product.findOne({ sku: "TEST-CLASSIC-TEE" });

    const response = await deleteProduct(product._id);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Product deleted successfully");
    expect(await Product.findById(product._id)).toBeNull();
    expect(await Product.countDocuments()).toBe(seedProducts.length - 1);
  });
});
