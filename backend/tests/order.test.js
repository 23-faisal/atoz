import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import Order from "../src/models/order.model.js";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let mongo;

const validOrder = (overrides = {}) => ({
  user: new mongoose.Types.ObjectId(),
  items: [
    {
      productId: new mongoose.Types.ObjectId(),
      name: "Order Shirt",
      image: "https://example.com/shirt.jpg",
      price: 1000,
      size: "M",
      color: "Red",
      quantity: 2,
    },
  ],
  shippingAddress: {
    fullName: "Test Buyer",
    phone: "01700000000",
    address: "1 Main Street",
    city: "Dhaka",
  },
  itemsPrice: 2000,
  shippingPrice: 100,
  taxPrice: 0,
  totalPrice: 2100,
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
  await Order.deleteMany({});
});

describe("Order model", () => {
  it("persists a valid order with sensible defaults", async () => {
    const order = await Order.create(validOrder());

    expect(order.status).toBe("pending");
    expect(order.payment.method).toBe("cod");
    expect(order.payment.status).toBe("pending");
    expect(order.shippingAddress.country).toBe("Bangladesh");
    expect(order.items).toHaveLength(1);
    expect(order.items[0].name).toBe("Order Shirt");
    expect(order.totalPrice).toBe(2100);
    expect(order.createdAt).toBeInstanceOf(Date);
    expect(order.updatedAt).toBeInstanceOf(Date);
  });

  it("defaults every money field to zero", async () => {
    const order = await Order.create(
      validOrder({
        itemsPrice: undefined,
        shippingPrice: undefined,
        taxPrice: undefined,
        totalPrice: undefined,
      })
    );

    expect(order.itemsPrice).toBe(0);
    expect(order.shippingPrice).toBe(0);
    expect(order.taxPrice).toBe(0);
    expect(order.totalPrice).toBe(0);
  });

  it("requires a user", async () => {
    const order = new Order(validOrder({ user: undefined }));

    await expect(order.validate()).rejects.toThrow(/user/);
  });

  it("requires at least one item", async () => {
    const order = new Order(validOrder({ items: [] }));

    await expect(order.validate()).rejects.toThrow(
      "An order must contain at least one item"
    );
  });

  it("requires an item snapshot and positive pricing", async () => {
    const missingName = new Order(
      validOrder({
        items: [{ ...validOrder().items[0], name: undefined }],
      })
    );
    const invalidQuantity = new Order(
      validOrder({
        items: [{ ...validOrder().items[0], quantity: 0 }],
      })
    );
    const negativePrice = new Order(
      validOrder({
        items: [{ ...validOrder().items[0], price: -1 }],
      })
    );

    await expect(missingName.validate()).rejects.toThrow(/name/);
    await expect(invalidQuantity.validate()).rejects.toThrow(/quantity/);
    await expect(negativePrice.validate()).rejects.toThrow(/price/);
  });

  it("requires the core shipping address fields", async () => {
    const order = new Order(
      validOrder({
        shippingAddress: {
          fullName: "Test Buyer",
          phone: "",
          address: "",
          city: "",
        },
      })
    );

    await expect(order.validate()).rejects.toThrow(/shippingAddress/);
  });

  it("rejects an unknown order status", async () => {
    const order = new Order(validOrder({ status: "refunded" }));

    await expect(order.validate()).rejects.toThrow(/status/);
  });

  it("rejects an unknown payment method or status", async () => {
    const invalidMethod = new Order(
      validOrder({ payment: { method: "paypal" } })
    );
    const invalidStatus = new Order(
      validOrder({ payment: { method: "cod", status: "captured" } })
    );

    await expect(invalidMethod.validate()).rejects.toThrow(/method/);
    await expect(invalidStatus.validate()).rejects.toThrow(/status/);
  });

  it("rejects negative totals", async () => {
    const order = new Order(validOrder({ totalPrice: -1 }));

    await expect(order.validate()).rejects.toThrow(/totalPrice/);
  });
});
