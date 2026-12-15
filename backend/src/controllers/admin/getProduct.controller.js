import mongoose from "mongoose";
import Product from "../../models/product.model.js";
import errorHandler, { normalizeError } from "../../utils/errorHandler.js";

/**
 * GET /api/admin/products/:id
 *
 * Fetches a single product for editing, including unpublished drafts. Public
 * product detail hides drafts, so administrators need this endpoint to edit
 * them.
 */
const getProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      throw errorHandler(404, "Product not found");
    }

    const product = await Product.findById(id);

    if (!product) {
      throw errorHandler(404, "Product not found");
    }

    return res.status(200).json({
      success: true,
      message: "Product found successfully",
      product,
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default getProduct;
