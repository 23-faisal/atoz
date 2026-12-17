import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-admin-coupons-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let Coupon;
let User;
let adminToken;
let customerToken;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const listCoupons = (query = "", token = adminToken) => {
  const agent = request(app).get(`/api/admin/coupons${query}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const getCoupon = (couponId, token = adminToken) => {
  const agent = request(app).get(`/api/admin/coupons/${couponId}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const createCoupon = (body, token = adminToken) => {
  const agent = request(app).post("/api/admin/coupons").send(body);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const updateCoupon = (couponId, body, token = adminToken) => {
  const agent = request(app)
    .patch(`/api/admin/coupons/${couponId}`)
    .send(body);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const deleteCoupon = (couponId, token = adminToken) => {
  const agent = request(app).delete(`/api/admin/coupons/${couponId}`);
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

const validCoupon = (overrides = {}) => ({
  code: "WELCOME10",
  discountType: "percentage",
  value: 10,
  ...overrides,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: Coupon } = await import("../src/models/coupon.model.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  await Coupon.init();

  const admin = await User.create({
    name: "Coupon Admin",
    email: "coupon-admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = signToken(admin);

  const customer = await User.create({
    name: "Coupon Customer",
    email: "coupon-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(async () => {
  await Coupon.deleteMany({});
  await Coupon.create([
    {
      code: "SAVE10",
      discountType: "percentage",
      value: 10,
      isActive: true,
    },
    {
      code: "FLAT250",
      discountType: "fixed",
      value: 250,
      minOrderValue: 1000,
      maxDiscount: 0,
      isActive: false,
    },
    {
      code: "SAVE20",
      discountType: "percentage",
      value: 20,
      maxDiscount: 150,
      isActive: true,
    },
  ]);
});

describe("admin coupon authorization", () => {
  it("requires authentication to list coupons", async () => {
    const response = await listCoupons("", null);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("forbids customers from every coupon route", async () => {
    const existing = await Coupon.findOne({ code: "SAVE10" });
    const responses = await Promise.all([
      listCoupons("", customerToken),
      getCoupon(existing._id, customerToken),
      createCoupon(validCoupon(), customerToken),
      updateCoupon(existing._id, { isActive: false }, customerToken),
      deleteCoupon(existing._id, customerToken),
    ]);

    responses.forEach((response) => {
      expect(response.status).toBe(403);
      expect(response.body.message).toMatch(/Forbidden/);
    });
  });
});

describe("GET /api/admin/coupons", () => {
  it("lists coupons with pagination metadata", async () => {
    const response = await listCoupons("?page=2&pageSize=2");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Coupons fetched successfully");
    expect(response.body.total).toBe(3);
    expect(response.body.page).toBe(2);
    expect(response.body.pageSize).toBe(2);
    expect(response.body.totalPages).toBe(2);
    expect(response.body.coupons).toHaveLength(1);
  });

  it("defaults to the first page and a bounded page size", async () => {
    const response = await listCoupons();

    expect(response.status).toBe(200);
    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(20);
  });

  it("searches coupon codes case-insensitively", async () => {
    const response = await listCoupons("?search=save");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(2);
    expect(response.body.coupons.map((coupon) => coupon.code).sort()).toEqual([
      "SAVE10",
      "SAVE20",
    ]);
  });

  it("treats regex metacharacters in search literally", async () => {
    const response = await listCoupons("?search=%25");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
    expect(response.body.coupons).toEqual([]);
  });

  it("filters by active state", async () => {
    const inactive = await listCoupons("?isActive=false");
    const active = await listCoupons("?isActive=true");

    expect(inactive.body.total).toBe(1);
    expect(inactive.body.coupons[0].code).toBe("FLAT250");
    expect(active.body.total).toBe(2);
    expect(
      active.body.coupons.every((coupon) => coupon.isActive === true)
    ).toBe(true);
  });

  it("rejects invalid filters and pagination", async () => {
    const badActive = await listCoupons("?isActive=maybe");
    const badPage = await listCoupons("?page=0");

    expect(badActive.status).toBe(400);
    expect(badActive.body.success).toBe(false);
    expect(badPage.status).toBe(400);
    expect(badPage.body.success).toBe(false);
  });
});

describe("GET /api/admin/coupons/:id", () => {
  it("returns one coupon for editing", async () => {
    const existing = await Coupon.findOne({ code: "SAVE20" });

    const response = await getCoupon(existing._id);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Coupon fetched successfully");
    expect(response.body.coupon).toMatchObject({
      _id: String(existing._id),
      code: "SAVE20",
      discountType: "percentage",
      value: 20,
      maxDiscount: 150,
    });
  });

  it("returns 404 for missing or malformed coupon ids", async () => {
    const missing = await getCoupon(new mongoose.Types.ObjectId());
    const malformed = await getCoupon("not-an-id");

    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Coupon not found");
    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("Coupon not found");
  });
});

describe("POST /api/admin/coupons", () => {
  it("creates a coupon with a normalized uppercase code", async () => {
    const response = await createCoupon(
      validCoupon({
        code: "  welcome10  ",
        minOrderValue: 500,
        maxDiscount: 100,
        expiresAt: "2030-01-01T00:00:00.000Z",
      })
    );

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Coupon created successfully");
    expect(response.body.coupon).toMatchObject({
      code: "WELCOME10",
      discountType: "percentage",
      value: 10,
      minOrderValue: 500,
      maxDiscount: 100,
      isActive: true,
    });
    expect(response.body.coupon.expiresAt).toBe("2030-01-01T00:00:00.000Z");
    expect(await Coupon.countDocuments({ code: "WELCOME10" })).toBe(1);
  });

  it.each([
    [
      "missing fields",
      { discountType: "percentage", value: 10 },
      /required/i,
    ],
    [
      "unknown discount type",
      validCoupon({ discountType: "bogo" }),
      /percentage or fixed/i,
    ],
    ["value below minimum", validCoupon({ value: 0 }), /at least 0.01/i],
    [
      "percentage above 100",
      validCoupon({ value: 101 }),
      /Percentage coupons cannot exceed 100/,
    ],
    [
      "negative minimum order",
      validCoupon({ minOrderValue: -1 }),
      /cannot be negative/i,
    ],
    [
      "invalid expiry",
      validCoupon({ expiresAt: "not-a-date" }),
      /valid date/i,
    ],
  ])("rejects %s", async (_name, body, expectedMessage) => {
    const response = await createCoupon(body);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Validation failed");
    expect(JSON.stringify(response.body.details)).toMatch(expectedMessage);
  });

  it("returns 409 for a duplicate code in any casing", async () => {
    const response = await createCoupon(validCoupon({ code: "save10" }));

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/code already exists/i);
  });
});

describe("PATCH /api/admin/coupons/:id", () => {
  it("updates a subset of fields while keeping the others", async () => {
    const coupon = await Coupon.findOne({ code: "FLAT250" });

    const response = await updateCoupon(coupon._id, {
      code: "flat300",
      value: 300,
      isActive: true,
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Coupon updated successfully");
    expect(response.body.coupon).toMatchObject({
      code: "FLAT300",
      discountType: "fixed",
      value: 300,
      minOrderValue: 1000,
      isActive: true,
    });
  });

  it("re-validates the merged coupon when the type changes", async () => {
    const coupon = await Coupon.findOne({ code: "FLAT250" });

    const response = await updateCoupon(coupon._id, {
      discountType: "percentage",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(JSON.stringify(response.body.details)).toMatch(
      /Percentage coupons cannot exceed 100/
    );
  });

  it("returns 409 when renaming to another coupon's code", async () => {
    const coupon = await Coupon.findOne({ code: "FLAT250" });

    const response = await updateCoupon(coupon._id, { code: "save10" });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/code already exists/i);
  });

  it("returns 404 for missing or malformed coupon ids", async () => {
    const missing = await updateCoupon(
      new mongoose.Types.ObjectId(),
      { isActive: false }
    );
    const malformed = await updateCoupon("not-an-id", { isActive: false });

    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Coupon not found");
    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("Coupon not found");
  });

  it("rejects invalid patch values", async () => {
    const coupon = await Coupon.findOne({ code: "SAVE10" });

    const response = await updateCoupon(coupon._id, { value: -5 });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });
});

describe("DELETE /api/admin/coupons/:id", () => {
  it("deletes an existing coupon", async () => {
    const coupon = await Coupon.findOne({ code: "SAVE20" });

    const response = await deleteCoupon(coupon._id);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Coupon deleted successfully");
    expect(response.body.coupon._id).toBe(String(coupon._id));
    expect(await Coupon.findById(coupon._id)).toBeNull();
  });

  it("returns 404 for missing or malformed coupon ids", async () => {
    const missing = await deleteCoupon(new mongoose.Types.ObjectId());
    const malformed = await deleteCoupon("not-an-id");

    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Coupon not found");
    expect(malformed.status).toBe(404);
    expect(malformed.body.message).toBe("Coupon not found");
  });
});
