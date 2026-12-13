import { useQuery } from "@tanstack/react-query";
import {
  getBestSellers,
  getNewArrivals,
  getProducts,
} from "@/api/products.js";
import { queryKeys } from "@/lib/queryClient.js";

const toArray = (value) => (Array.isArray(value) ? value : []);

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
