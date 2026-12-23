import { useQuery } from "@tanstack/react-query";
import {
  getBestSellers,
  getNewArrivals,
  getProductFacets,
  getProducts,
  getSimilarProducts,
  getSingleProduct,
} from "@/api/products.js";
import { queryKeys } from "@/lib/queryClient.js";

const toArray = (value) => (Array.isArray(value) ? value : []);

const toPositiveInteger = (value, fallback) => {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

/**
 * Fetch a filtered product list.
 *
 * @param {Record<string, unknown>} [filters]
 */
export const useProducts = (filters = {}) =>
  useQuery({
    queryKey: queryKeys.products.all(filters),
    queryFn: () => getProducts(filters),
    select: (data) => toArray(data?.products),
  });

/**
 * Fetch a paginated product list with its pagination metadata.
 *
 * Keeps the previous page visible while a new page or filter loads so the
 * catalogue does not collapse or jump while refetching.
 *
 * @param {Record<string, unknown>} [filters]
 */
export const useProductPage = (filters = {}) =>
  useQuery({
    queryKey: queryKeys.products.all(filters),
    queryFn: () => getProducts(filters),
    placeholderData: (previousData) => previousData,
    select: (data) => ({
      products: toArray(data?.products),
      page: toPositiveInteger(data?.page, 1),
      pageSize: toPositiveInteger(data?.pageSize, 0),
      total: Number.isFinite(Number(data?.total)) ? Number(data.total) : 0,
      totalPages: Number.isFinite(Number(data?.totalPages))
        ? Math.max(Math.floor(Number(data.totalPages)), 0)
        : 0,
    }),
  });

/**
 * Fetch facet counts for the same catalogue filters without paging/sorting.
 *
 * @param {Record<string, unknown>} [filters]
 */
export const useProductFacets = (filters = {}) =>
  useQuery({
    queryKey: queryKeys.products.facets(filters),
    queryFn: () => getProductFacets(filters),
    placeholderData: (previousData) => previousData,
    select: (data) => data?.facets ?? null,
  });

export const useNewArrivals = () =>
  useQuery({
    queryKey: queryKeys.products.newArrivals,
    queryFn: getNewArrivals,
    select: (data) => toArray(data?.newArrivals),
  });

export const useBestSellers = () =>
  useQuery({
    queryKey: queryKeys.products.bestSellers,
    queryFn: getBestSellers,
    select: (data) => toArray(data?.bestSellerProduct),
  });

/**
 * Fetch a single product by id.
 *
 * A missing id disables the query; a `404` surfaces as an error so the page can
 * show a "not found" state.
 */
export const useProduct = (productId) =>
  useQuery({
    queryKey: queryKeys.products.detail(productId),
    queryFn: () => getSingleProduct(productId),
    select: (data) => data?.product ?? null,
    enabled: Boolean(productId),
  });

export const useSimilarProducts = (productId) =>
  useQuery({
    queryKey: queryKeys.products.similar(productId),
    queryFn: () => getSimilarProducts(productId),
    select: (data) => toArray(data?.similarProduct),
    enabled: Boolean(productId),
  });
