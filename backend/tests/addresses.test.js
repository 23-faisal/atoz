import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

process.env.JWT_SECRET = "test-addresses-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let User;

let customer;
let otherCustomer;
let customerToken;
let otherCustomerToken;

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const addressPayload = (overrides = {}) => ({
  label: "Home",
  fullName: "AtoZ Customer",
  phone: "01700000000",
  address: "12 Test Street",
  city: "Dhaka",
  postalCode: "1207",
  country: "Bangladesh",
  ...overrides,
});

const withToken = (agent, token = customerToken) =>
  token ? agent.set("Authorization", `Bearer ${token}`) : agent;

const listAddresses = (token = customerToken) =>
  withToken(request(app).get("/api/users/addresses"), token);

const createAddress = (body, token = customerToken) =>
  withToken(request(app).post("/api/users/addresses").send(body), token);

const updateAddress = (addressId, body, token = customerToken) =>
  withToken(
    request(app).patch(`/api/users/addresses/${addressId}`).send(body),
    token
  );

const deleteAddress = (addressId, token = customerToken) =>
  withToken(request(app).delete(`/api/users/addresses/${addressId}`), token);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  customer = await User.create({
    name: "Address Customer",
    email: "address-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);

  otherCustomer = await User.create({
    name: "Other Address Customer",
    email: "other-address@atoz.com",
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
  await User.updateMany(
    { _id: { $in: [customer._id, otherCustomer._id] } },
    { $set: { addresses: [] } }
  );
});

describe("address authentication", () => {
  it("protects every address endpoint", async () => {
    const id = new mongoose.Types.ObjectId();

    const list = await listAddresses(null);
    const create = await createAddress(addressPayload(), null);
    const update = await updateAddress(id, { city: "Sylhet" }, null);
    const remove = await deleteAddress(id, null);

    expect(list.status).toBe(401);
    expect(create.status).toBe(401);
    expect(update.status).toBe(401);
    expect(remove.status).toBe(401);
  });
});

describe("POST /api/users/addresses", () => {
  it("saves the first address as the default", async () => {
    const response = await createAddress(addressPayload());

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.address).toMatchObject({
      label: "Home",
      fullName: "AtoZ Customer",
      phone: "01700000000",
      address: "12 Test Street",
      city: "Dhaka",
      postalCode: "1207",
      country: "Bangladesh",
      isDefault: true,
    });
    expect(response.body.address._id).toBeDefined();
    expect(response.body.addresses).toHaveLength(1);
  });

  it("fills optional fields and validates required ones", async () => {
    const defaults = await createAddress({
      fullName: "Default Fields",
      phone: "01700000001",
      address: "1 Minimal Road",
      city: "Rajshahi",
    });

    expect(defaults.status).toBe(201);
    expect(defaults.body.address).toMatchObject({
      label: "",
      postalCode: "",
      country: "Bangladesh",
    });

    const invalid = await createAddress({ city: "Dhaka" });

    expect(invalid.status).toBe(400);
    expect(invalid.body.success).toBe(false);
  });

  it("keeps the default on the first address when another is added", async () => {
    const first = await createAddress(addressPayload());
    const second = await createAddress(
      addressPayload({ label: "Office", city: "Chattogram" })
    );

    expect(second.status).toBe(201);
    expect(second.body.address.isDefault).toBe(false);

    const list = await listAddresses();

    expect(list.body.addresses).toHaveLength(2);
    expect(
      list.body.addresses.filter((address) => address.isDefault)
    ).toHaveLength(1);
    expect(list.body.addresses[0]._id).toBe(first.body.address._id);
    expect(list.body.addresses[0].isDefault).toBe(true);
  });

  it("moves the default when a new address asks for it", async () => {
    await createAddress(addressPayload());
    const second = await createAddress(
      addressPayload({ label: "Office", isDefault: true })
    );

    expect(second.body.address.isDefault).toBe(true);

    const list = await listAddresses();
    const defaults = list.body.addresses.filter((address) => address.isDefault);

    expect(defaults).toHaveLength(1);
    expect(defaults[0]._id).toBe(second.body.address._id);
  });

  it("caps the number of saved addresses", async () => {
    for (let index = 0; index < 10; index += 1) {
      const response = await createAddress(
        addressPayload({ label: `Address ${index}` })
      );
      expect(response.status).toBe(201);
    }

    const overflow = await createAddress(addressPayload({ label: "Eleven" }));

    expect(overflow.status).toBe(400);
    expect(overflow.body.message).toContain("10");

    const list = await listAddresses();
    expect(list.body.addresses).toHaveLength(10);
  });
});

describe("GET /api/users/addresses", () => {
  it("only returns the signed-in customer's addresses", async () => {
    const mine = await createAddress(addressPayload());
    const theirs = await createAddress(
      addressPayload({ fullName: "Someone Else" }),
      otherCustomerToken
    );

    const response = await listAddresses();

    expect(response.status).toBe(200);
    expect(response.body.addresses).toHaveLength(1);
    expect(response.body.addresses[0]._id).toBe(mine.body.address._id);
    expect(response.body.addresses[0]._id).not.toBe(theirs.body.address._id);
  });
});

describe("PATCH /api/users/addresses/:addressId", () => {
  it("updates the saved address fields", async () => {
    const created = await createAddress(addressPayload());

    const response = await updateAddress(created.body.address._id, {
      fullName: "Updated Name",
      city: "Sylhet",
      postalCode: "3100",
    });

    expect(response.status).toBe(200);
    expect(response.body.address).toMatchObject({
      fullName: "Updated Name",
      city: "Sylhet",
      postalCode: "3100",
      isDefault: true,
    });

    const list = await listAddresses();
    expect(list.body.addresses[0].fullName).toBe("Updated Name");
  });

  it("moves the default flag without unsetting it", async () => {
    const first = await createAddress(addressPayload());
    const second = await createAddress(addressPayload({ label: "Office" }));

    const moved = await updateAddress(second.body.address._id, {
      isDefault: true,
    });
    expect(moved.status).toBe(200);

    const cleared = await updateAddress(second.body.address._id, {
      isDefault: false,
    });
    expect(cleared.status).toBe(200);
    expect(cleared.body.address.isDefault).toBe(true);

    const list = await listAddresses();
    expect(list.body.addresses[0]._id).toBe(first.body.address._id);
    expect(list.body.addresses[0].isDefault).toBe(false);
    expect(list.body.addresses[1].isDefault).toBe(true);
  });

  it("rejects an empty update and unknown addresses", async () => {
    const created = await createAddress(addressPayload());

    const empty = await updateAddress(created.body.address._id, {});
    const unknown = await updateAddress(new mongoose.Types.ObjectId(), {
      city: "Sylhet",
    });
    const invalid = await updateAddress("not-an-id", { city: "Sylhet" });

    expect(empty.status).toBe(400);
    expect(unknown.status).toBe(404);
    expect(invalid.status).toBe(404);
  });

  it("cannot update another customer's address", async () => {
    const theirs = await createAddress(addressPayload(), otherCustomerToken);

    const response = await updateAddress(theirs.body.address._id, {
      city: "Hacked",
    });

    expect(response.status).toBe(404);

    const theirList = await listAddresses(otherCustomerToken);
    expect(theirList.body.addresses[0].city).toBe("Dhaka");
  });
});

describe("DELETE /api/users/addresses/:addressId", () => {
  it("deletes an address and promotes a new default", async () => {
    const first = await createAddress(addressPayload());
    const second = await createAddress(addressPayload({ label: "Office" }));

    const response = await deleteAddress(first.body.address._id);

    expect(response.status).toBe(200);
    expect(response.body.addresses).toHaveLength(1);
    expect(response.body.addresses[0]._id).toBe(second.body.address._id);
    expect(response.body.addresses[0].isDefault).toBe(true);
  });

  it("returns 404 for unknown or another customer's address", async () => {
    const theirs = await createAddress(addressPayload(), otherCustomerToken);

    const unknown = await deleteAddress(new mongoose.Types.ObjectId());
    const forbidden = await deleteAddress(theirs.body.address._id);

    expect(unknown.status).toBe(404);
    expect(forbidden.status).toBe(404);

    const theirList = await listAddresses(otherCustomerToken);
    expect(theirList.body.addresses).toHaveLength(1);
  });
});
