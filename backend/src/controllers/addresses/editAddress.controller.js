import { updateAddress } from "../../services/address.service.js";
import { normalizeError } from "../../utils/errorHandler.js";
import { updateAddressSchema } from "../../validator/address.validator.js";

/**
 * PATCH /api/users/addresses/:addressId
 *
 * Updates one of the signed-in customer's addresses. Setting `isDefault` moves
 * the default flag from the previous address.
 */
const editAddress = async (req, res, next) => {
  try {
    const changes = updateAddressSchema.parse(req.body);
    const { address, addresses } = await updateAddress(
      req.user._id,
      req.params.addressId,
      changes
    );

    return res.status(200).json({
      success: true,
      message: "Address updated successfully",
      address,
      addresses,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default editAddress;
