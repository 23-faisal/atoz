import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/addresses", () => ({
  getAddresses: vi.fn(),
  createAddress: vi.fn(),
  updateAddress: vi.fn(),
  deleteAddress: vi.fn(),
}));

import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from "@/api/addresses";
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useUpdateAddress,
} from "@/hooks/useAddresses";
import { queryKeys } from "@/lib/queryClient";

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return {
    client,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
};

const makeAddress = (overrides = {}) => ({
  _id: "address-1",
  label: "Home",
  fullName: "AtoZ Customer",
  phone: "01700000000",
  address: "12 Test Street",
  city: "Dhaka",
  postalCode: "1207",
  country: "Bangladesh",
  isDefault: true,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useAddresses", () => {
  it("normalizes the saved address list", async () => {
    getAddresses.mockResolvedValue({ addresses: [makeAddress()] });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useAddresses(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAddresses).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual([makeAddress()]);
  });

  it("falls back to an empty list for a malformed payload", async () => {
    getAddresses.mockResolvedValue({ success: true });

    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useAddresses(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([]);
  });

  it("stays disabled for guests", () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useAddresses({ enabled: false }), {
      wrapper,
    });

    expect(getAddresses).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("address mutations", () => {
  it("creates an address and refreshes the list", async () => {
    createAddress.mockResolvedValue({ address: makeAddress() });
    const { client, wrapper } = createWrapper();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(() => useCreateAddress(), { wrapper });
    const input = { fullName: "New Buyer", city: "Sylhet" };

    await act(async () => {
      await result.current.mutateAsync(input);
    });

    expect(createAddress).toHaveBeenCalledWith(input);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.addresses.root,
    });
  });

  it("updates an address by id and refreshes the list", async () => {
    updateAddress.mockResolvedValue({ address: makeAddress() });
    const { client, wrapper } = createWrapper();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(() => useUpdateAddress(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        addressId: "address-1",
        city: "Chattogram",
      });
    });

    expect(updateAddress).toHaveBeenCalledWith("address-1", {
      city: "Chattogram",
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.addresses.root,
    });
  });

  it("deletes an address by id and refreshes the list", async () => {
    deleteAddress.mockResolvedValue({ addresses: [] });
    const { client, wrapper } = createWrapper();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(() => useDeleteAddress(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("address-1");
    });

    expect(deleteAddress).toHaveBeenCalledWith("address-1");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.addresses.root,
    });
  });
});
