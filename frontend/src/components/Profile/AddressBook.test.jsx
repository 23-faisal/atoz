import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAddresses", () => ({
  useAddresses: vi.fn(),
  useCreateAddress: vi.fn(),
  useUpdateAddress: vi.fn(),
  useDeleteAddress: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AddressBook from "@/components/Profile/AddressBook";
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useUpdateAddress,
} from "@/hooks/useAddresses";
import { toast } from "sonner";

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

let createAddress;
let updateAddress;
let deleteAddress;
let refetch;

const setAddresses = (overrides = {}) =>
  useAddresses.mockReturnValue({
    data: [makeAddress()],
    isPending: false,
    isError: false,
    refetch,
    ...overrides,
  });

beforeEach(() => {
  vi.clearAllMocks();

  refetch = vi.fn();
  createAddress = vi.fn().mockResolvedValue({});
  updateAddress = vi.fn().mockResolvedValue({});
  deleteAddress = vi.fn().mockResolvedValue({});

  useCreateAddress.mockReturnValue({ mutateAsync: createAddress });
  useUpdateAddress.mockReturnValue({ mutateAsync: updateAddress });
  useDeleteAddress.mockReturnValue({ mutateAsync: deleteAddress });
  setAddresses();
});

describe("AddressBook", () => {
  it("lists saved addresses and marks the default", () => {
    render(<AddressBook />);

    expect(
      screen.getByRole("heading", { name: "Saved addresses" })
    ).toBeInTheDocument();
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    expect(screen.getByText("12 Test Street, Dhaka 1207")).toBeInTheDocument();
  });

  it("shows an empty state when nothing is saved", () => {
    setAddresses({ data: [] });

    render(<AddressBook />);

    expect(
      screen.getByText("No saved addresses yet. Add one below to speed up checkout.")
    ).toBeInTheDocument();
  });

  it("saves a new address", async () => {
    setAddresses({ data: [] });

    render(<AddressBook />);

    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "New Buyer" },
    });
    fireEvent.change(screen.getByLabelText("Phone"), {
      target: { value: "01800000000" },
    });
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "9 New Road" },
    });
    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Sylhet" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save address" }));

    await waitFor(() =>
      expect(createAddress).toHaveBeenCalledWith({
        label: "",
        fullName: "New Buyer",
        phone: "01800000000",
        address: "9 New Road",
        city: "Sylhet",
        postalCode: "",
        country: "Bangladesh",
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Address saved");
  });

  it("edits an existing address", async () => {
    render(<AddressBook />);

    fireEvent.click(screen.getByRole("button", { name: "Edit Home" }));

    expect(screen.getByLabelText("Full name")).toHaveValue("AtoZ Customer");

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Chattogram" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update address" }));

    await waitFor(() =>
      expect(updateAddress).toHaveBeenCalledWith({
        addressId: "address-1",
        label: "Home",
        fullName: "AtoZ Customer",
        phone: "01700000000",
        address: "12 Test Street",
        city: "Chattogram",
        postalCode: "1207",
        country: "Bangladesh",
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Address updated");
  });

  it("deletes an address", async () => {
    render(<AddressBook />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Home" }));

    await waitFor(() =>
      expect(deleteAddress).toHaveBeenCalledWith("address-1")
    );
    expect(toast.success).toHaveBeenCalledWith("Address deleted");
  });

  it("moves the default to another address", async () => {
    setAddresses({
      data: [
        makeAddress(),
        makeAddress({
          _id: "address-2",
          label: "Office",
          isDefault: false,
        }),
      ],
    });

    render(<AddressBook />);

    fireEvent.click(
      screen.getByRole("button", { name: "Make Office the default address" })
    );

    await waitFor(() =>
      expect(updateAddress).toHaveBeenCalledWith({
        addressId: "address-2",
        isDefault: true,
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Default address updated");
  });

  it("announces loading and shows a retry when loading fails", () => {
    setAddresses({ data: [], isPending: true });
    const { unmount } = render(<AddressBook />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading addresses…");
    unmount();

    setAddresses({ data: [], isError: true });
    render(<AddressBook />);

    expect(
      screen.getByText("Unable to load your saved addresses.")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("has no serious or critical axe violations", async () => {
    render(<AddressBook />);

    await expectAccessible();
  });
});
