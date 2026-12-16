import { api } from "@/lib/api.js";

/**
 * Saved-address calls. Every request is scoped to the signed-in customer by
 * the backend; these helpers never send a user id.
 */

export const getAddresses = () => api.get("/users/addresses");

export const createAddress = (address) => api.post("/users/addresses", address);

export const updateAddress = (addressId, changes) =>
  api.patch(`/users/addresses/${addressId}`, changes);

export const deleteAddress = (addressId) =>
  api.delete(`/users/addresses/${addressId}`);
