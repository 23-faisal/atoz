import { uploadImageBuffer } from "../../services/cloudinary.service.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";

/**
 * POST /api/admin/uploads/image
 *
 * Uploads one validated image to Cloudinary (admin only) and returns the
 * secure URL and public id the product editor stores.
 */
const uploadProductImage = async (req, res, next) => {
  try {
    if (!req.file) {
      throw errorHandler(400, "Image file is required");
    }

    const image = await uploadImageBuffer(req.file.buffer);

    return res.status(201).json({
      success: true,
      message: "Image uploaded",
      image,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default uploadProductImage;
