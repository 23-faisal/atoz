import { deleteAddress } from "../../services/address.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * DELETE /api/users/addresses/:addressId
 *
 * Removes one of the signed-in customer's addresses. Deleting the default
 * promotes the next saved address so checkout always has one to offer.
 */
const removeAddress = async (req, res, next) => {
  try {
    const { addresses } = await deleteAddress(
      req.user._id,
      req.params.addressId
    );

    return res.status(200).json({
      success: true,
      message: "Address deleted successfully",
      addresses,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default removeAddress;
