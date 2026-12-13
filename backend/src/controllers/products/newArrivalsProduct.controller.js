import { normalizeError } from "../../utils/errorHandler.js";
import Product from "../../models/product.model.js";

const getNewArrivalsProduct = async (req, res, next) => {
  try {
    const newArrivals = await Product.find({ isPublished: true })
      .sort({
        createdAt: -1,
      })
      .limit(8);

    if (!newArrivals) {
      return res.status(404).json({
        success: false,
        message: "Could not found new arrivals",
      });
    }

    res.status(200).json({
      success: true,
      message: "Successfully found new arrivals product",
      newArrivals,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getNewArrivalsProduct;
