import { api } from "@/lib/api.js";

/**
 * Product API calls. All reads are public and return only published products.
 */

export const getProducts = (filters = {}) =>
  api.get("/products/all-products", { query: filters });

export const getNewArrivals = () => api.get("/products/new-arrivals");

export const getBestSellers = () => api.get("/products/best-seller");

export const getSingleProduct = (productId) =>
  api.get(`/products/${productId}`);

export const getSimilarProducts = (productId) =>
  api.get(`/products/similar-product/${productId}`);
