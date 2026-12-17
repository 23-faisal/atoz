import mongoose from "mongoose";
import Product from "../../models/product.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

const getSimilarProduct = async (req, res, next) => {
  const { id } = req.params;
  try {
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const product = await Product.findOne({ _id: id, isPublished: true });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const similarProduct = await Product.find({
      _id: { $ne: id }, //exclude the current product id
      isPublished: true,
      gender: product.gender,
      category: product.category,
    }).limit(4);

    return res.status(200).json({
      success: true,
      message: "Similar product found successfully",
      similarProduct,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getSimilarProduct;
