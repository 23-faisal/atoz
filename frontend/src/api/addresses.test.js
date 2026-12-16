import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { api } from "@/lib/api";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "@/api/addresses";

const address = {
  fullName: "AtoZ Customer",
  phone: "01700000000",
  address: "12 Test Street",
  city: "Dhaka",
  postalCode: "1207",
  country: "Bangladesh",
};

beforeEach(() => {
  Object.values(api).forEach((method) => method.mockReset());
});

describe("address API", () => {
  it("lists the signed-in customer's addresses", () => {
    getAddresses();

    expect(api.get).toHaveBeenCalledWith("/users/addresses");
  });

  it("creates an address", () => {
    createAddress(address);

    expect(api.post).toHaveBeenCalledWith("/users/addresses", address);
  });

  it("updates one address by id", () => {
    updateAddress("address-1", { city: "Sylhet" });

    expect(api.patch).toHaveBeenCalledWith("/users/addresses/address-1", {
      city: "Sylhet",
    });
  });

  it("deletes one address by id", () => {
    deleteAddress("address-1");

    expect(api.delete).toHaveBeenCalledWith("/users/addresses/address-1");
  });
});
