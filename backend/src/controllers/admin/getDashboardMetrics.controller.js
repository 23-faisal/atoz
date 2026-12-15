import Order from "../../models/order.model.js";
import Product from "../../models/product.model.js";
import User from "../../models/user.model.js";
import { normalizeError } from "../../utils/errorHandler.js";

const RECENT_ORDER_LIMIT = 5;

/**
 * GET /api/admin/metrics
 *
 * Dashboard totals for administrators. Revenue excludes cancelled orders;
 * product counts include drafts because administrators manage the full
 * catalogue.
 */
const getDashboardMetrics = async (req, res, next) => {
  try {
    const [revenueResult, orderCount, productCount, userCount, recentOrders] =
      await Promise.all([
        Order.aggregate([
          { $match: { status: { $ne: "cancelled" } } },
          { $group: { _id: null, total: { $sum: "$totalPrice" } } },
        ]),
        Order.countDocuments(),
        Product.countDocuments(),
        User.countDocuments(),
        Order.find()
          .sort({ createdAt: -1, _id: -1 })
          .limit(RECENT_ORDER_LIMIT)
          .select("_id user totalPrice status createdAt")
          .populate("user", "name email"),
      ]);

    return res.status(200).json({
      success: true,
      message: "Dashboard metrics fetched successfully",
      metrics: {
        revenue: revenueResult[0]?.total ?? 0,
        orderCount,
        productCount,
        userCount,
        recentOrders,
      },
    });
  } catch (error) {
    return next(normalizeError(error));
  }
};

export default getDashboardMetrics;
