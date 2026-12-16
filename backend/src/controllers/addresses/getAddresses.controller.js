import { listAddresses } from "../../services/address.service.js";
import { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/users/addresses
 *
 * The signed-in customer's saved addresses.
 */
const getAddresses = async (req, res, next) => {
  try {
    const addresses = await listAddresses(req.user._id);

    return res.status(200).json({
      success: true,
      message: "Addresses fetched successfully",
      addresses,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default getAddresses;
