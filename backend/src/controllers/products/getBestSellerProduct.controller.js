import Order from "../../models/order.model.js";
import Product from "../../models/product.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

const BEST_SELLER_LIMIT = 9;

/**
 * Rank published products by units sold in non-cancelled orders.
 *
 * Products without sales fall back to their rating, then newest first, so a
 * fresh catalogue still shows a sensible list before orders accumulate.
 */
const getBestSellerProduct = async (req, res, next) => {
  try {
    const sales = await Order.aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          unitsSold: { $sum: "$items.quantity" },
        },
      },
    ]);

    const unitsSoldByProduct = new Map(
      sales.map((row) => [String(row._id), row.unitsSold])
    );

    const products = await Product.find({ isPublished: true }).sort({
      rating: -1,
      createdAt: -1,
    });

    const bestSellerProduct = products
      .map((product) => ({
        product,
        unitsSold: unitsSoldByProduct.get(String(product._id)) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.unitsSold - a.unitsSold ||
          (b.product.rating ?? 0) - (a.product.rating ?? 0) ||
          new Date(b.product.createdAt) - new Date(a.product.createdAt)
      )
      .slice(0, BEST_SELLER_LIMIT)
      .map(({ product }) => product);

    res.status(200).json({
      success: true,
      message: "Best seller products found successfully",
      bestSellerProduct,
    });
  } catch (error) {
    next(normalizeError(error));
  }
};

export default getBestSellerProduct;
