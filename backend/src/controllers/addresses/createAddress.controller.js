import { addAddress } from "../../services/address.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { createAddressSchema } from "../../validator/address.validator.js";

/**
 * POST /api/users/addresses
 *
 * Saves a new address for the signed-in customer. The first address, or one
 * explicitly flagged as default, becomes the default for checkout.
 */
const createAddress = async (req, res, next) => {
  try {
    const input = createAddressSchema.parse(req.body);
    const { address, addresses } = await addAddress(req.user._id, input);

    return res.status(201).json({
      success: true,
      message: "Address added successfully",
      address,
      addresses,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default createAddress;
