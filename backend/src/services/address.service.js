import mongoose from "mongoose";

import User from "../models/user.model.js";
import errorHandler from "../utils/errorHandler.js";

export const MAX_ADDRESSES = 10;

/**
 * Addresses are stored on the user document, so every operation is scoped by
 * the authenticated user id and can never reach another customer's list.
 */
const getUserWithAddresses = async (userId) => {
  const user = await User.findById(userId);

  if (!user) {
    throw errorHandler(404, "User not found");
  }

  return user;
};

export const listAddresses = async (userId) => {
  const user = await getUserWithAddresses(userId);

  return user.addresses;
};

export const addAddress = async (userId, input) => {
  const user = await getUserWithAddresses(userId);

  if (user.addresses.length >= MAX_ADDRESSES) {
    throw errorHandler(
      400,
      `You can save up to ${MAX_ADDRESSES} addresses`
    );
  }

  // The first address becomes the default automatically.
  const makeDefault = input.isDefault || user.addresses.length === 0;

  if (makeDefault) {
    user.addresses.forEach((address) => {
      address.isDefault = false;
    });
  }

  user.addresses.push({ ...input, isDefault: makeDefault });
  await user.save();

  return {
    address: user.addresses[user.addresses.length - 1],
    addresses: user.addresses,
  };
};

export const updateAddress = async (userId, addressId, changes) => {
  if (!mongoose.isValidObjectId(addressId)) {
    throw errorHandler(404, "Address not found");
  }

  const user = await getUserWithAddresses(userId);
  const address = user.addresses.id(addressId);

  if (!address) {
    throw errorHandler(404, "Address not found");
  }

  const { isDefault, ...fields } = changes;
  Object.assign(address, fields);

  if (isDefault === true) {
    user.addresses.forEach((item) => {
      item.isDefault = item._id.equals(address._id);
    });
  }
  // Un-setting the default directly is ignored: once a list has a default it
  // keeps one, and customers move it by marking another address instead.

  await user.save();

  return { address, addresses: user.addresses };
};

export const deleteAddress = async (userId, addressId) => {
  if (!mongoose.isValidObjectId(addressId)) {
    throw errorHandler(404, "Address not found");
  }

  const user = await getUserWithAddresses(userId);
  const address = user.addresses.id(addressId);

  if (!address) {
    throw errorHandler(404, "Address not found");
  }

  const wasDefault = address.isDefault;
  user.addresses.pull(addressId);

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save();

  return { addresses: user.addresses };
};
