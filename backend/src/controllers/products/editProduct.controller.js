import errorHandler, { normalizeError } from "../../utils/errorHandler.js";
import productSchema from "../../validator/productSchema.validator.js";
import Product from "../../models/product.model.js";

const editProduct = async (req, res, next) => {
  try {
    const product = productSchema.parse(req.body);

    const productId = req.params.id;

    const productExists = await Product.findById(productId);
    if (!productExists) {
      return next(errorHandler(404, "Product not found"));
    }

    // `user` is the original owner and is intentionally not part of the update.
    const updatedProduct = await Product.findByIdAndUpdate(
      productId,
      { ...product },
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedProduct) {
      return next(errorHandler(500, "Failed to update product"));
    }

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default editProduct;
