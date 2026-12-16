import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "@/api/addresses.js";
import { queryKeys } from "@/lib/queryClient.js";

/**
 * The signed-in customer's saved addresses.
 *
 * Guests pass `{ enabled: false }` so an unauthenticated request is never sent.
 */
export const useAddresses = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: queryKeys.addresses.root,
    queryFn: getAddresses,
    select: (payload) =>
      Array.isArray(payload?.addresses) ? payload.addresses : [],
    enabled,
  });

const useInvalidateAddresses = () => {
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.addresses.root });
};

export const useCreateAddress = () => {
  const invalidate = useInvalidateAddresses();

  return useMutation({
    mutationFn: (address) => createAddress(address),
    onSuccess: invalidate,
  });
};

export const useUpdateAddress = () => {
  const invalidate = useInvalidateAddresses();

  return useMutation({
    mutationFn: ({ addressId, ...changes }) =>
      updateAddress(addressId, changes),
    onSuccess: invalidate,
  });
};

export const useDeleteAddress = () => {
  const invalidate = useInvalidateAddresses();

  return useMutation({
    mutationFn: (addressId) => deleteAddress(addressId),
    onSuccess: invalidate,
  });
};
