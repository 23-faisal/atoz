import { normalizeError } from "../../utils/errorHandler.js";
import Product from "../../models/product.model.js";

const NEW_ARRIVALS_LIMIT = 9;

const getNewArrivalsProduct = async (req, res, next) => {
  try {
    const newArrivals = await Product.find({ isPublished: true })
      .sort({
        createdAt: -1,
      })
      .limit(NEW_ARRIVALS_LIMIT);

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
