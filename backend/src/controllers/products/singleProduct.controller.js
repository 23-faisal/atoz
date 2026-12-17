import mongoose from "mongoose";
import Product from "../../models/product.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

const getSingleProductById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      isPublished: true,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product found successfully",
      product,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getSingleProductById;
