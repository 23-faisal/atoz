import mongoose from "mongoose";
import Product from "../../models/product.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import productStatusSchema from "../../validator/productStatus.validator.js";

/**
 * PATCH /api/admin/products/:id/status
 *
 * Publishes or unpublishes a product without resubmitting the whole edit
 * form. Only `isPublished` is changed, so concurrent edits to other fields are
 * not overwritten.
 */
const updateProductStatus = async (req, res, next) => {
  try {
    const { isPublished } = productStatusSchema.parse(req.body);
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      throw errorHandler(404, "Product not found");
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { isPublished },
      { returnDocument: "after", runValidators: true }
    );

    if (!product) {
      throw errorHandler(404, "Product not found");
    }

    return res.status(200).json({
      success: true,
      message: isPublished
        ? "Product published successfully"
        : "Product moved to draft",
      product,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default updateProductStatus;
