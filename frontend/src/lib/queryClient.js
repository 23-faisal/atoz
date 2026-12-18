import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api.js";

/**
 * Retry policy shared by every query.
 *
 * Client errors (4xx) will not succeed on retry, so fail fast. Network
 * failures (status 0) and server errors (5xx) get two extra attempts.
 *
 * @param {number} failureCount
 * @param {unknown} error
 * @returns {boolean}
 */
export const shouldRetry = (failureCount, error) => {
  if (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }

  return failureCount < 2;
};

/**
 * Build a fresh query client with the project defaults.
 *
 * @returns {QueryClient}
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Product/catalog data changes slowly; one minute avoids refetch storms.
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
      },
      mutations: {
        // Writes should surface errors immediately instead of retrying blindly.
        retry: false,
      },
    },
  });

export const queryClient = createQueryClient();

/**
 * Central query keys.
 *
 * Conventions:
 * - top-level key is the domain (`auth`, `products`, `cart`, `orders`),
 * - list keys include their filters so different views cache separately,
 * - detail keys include the resource id.
 *
 * Keeping them here prevents typo-driven cache misses across the app.
 */
export const queryKeys = {
  auth: {
    profile: ["auth", "profile"],
  },
  products: {
    listsRoot: ["products", "list"],
    all: (filters = {}) => ["products", "list", filters],
    facets: (filters = {}) => ["products", "facets", filters],
    detail: (productId) => ["products", "detail", productId],
    similar: (productId) => ["products", "similar", productId],
    reviews: (productId) => ["products", "reviews", productId],
    bestSellers: ["products", "best-sellers"],
    newArrivals: ["products", "new-arrivals"],
  },
  cart: {
    root: ["cart"],
  },
  wishlist: {
    root: ["wishlist"],
  },
  addresses: {
    root: ["addresses"],
  },
  orders: {
    all: ["orders"],
    adminAll: ["orders", "admin", "all"],
    detail: (orderId) => ["orders", orderId],
  },
  admin: {
    metrics: ["admin", "metrics"],
    usersRoot: ["admin", "users"],
    users: (filters = {}) => ["admin", "users", filters],
    productsRoot: ["admin", "products"],
    products: (filters = {}) => ["admin", "products", filters],
    product: (productId) => ["admin", "products", "detail", productId],
    auditLogsRoot: ["admin", "audit-logs"],
    auditLogs: (filters = {}) => ["admin", "audit-logs", filters],
    couponsRoot: ["admin", "coupons"],
    coupons: (filters = {}) => ["admin", "coupons", filters],
    coupon: (couponId) => ["admin", "coupons", "detail", couponId],
  },
};

export default queryClient;
