import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useUpdateAddress,
} from "@/hooks/useAddresses";

export const MAX_ADDRESSES = 10;

const emptyAddress = {
  label: "",
  fullName: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
  country: "Bangladesh",
};

const addressName = (address) => address.label || address.fullName;

const AddressBook = () => {
  const { data: addresses = [], isPending, isError, refetch } = useAddresses();
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();

  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: emptyAddress });

  const atLimit = addresses.length >= MAX_ADDRESSES;

  const startEdit = (address) => {
    setEditingId(address._id);
    reset({
      label: address.label ?? "",
      fullName: address.fullName ?? "",
      phone: address.phone ?? "",
      address: address.address ?? "",
      city: address.city ?? "",
      postalCode: address.postalCode ?? "",
      country: address.country ?? "Bangladesh",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    reset(emptyAddress);
  };

  const onSubmit = async (values) => {
    setSaving(true);

    try {
      if (editingId) {
        await updateAddress.mutateAsync({ addressId: editingId, ...values });
        toast.success("Address updated");
      } else {
        await createAddress.mutateAsync(values);
        toast.success("Address saved");
      }

      cancelEdit();
    } catch (error) {
      toast.error(error?.message || "Could not save the address");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (address) => {
    try {
      await deleteAddress.mutateAsync(address._id);
      toast.success("Address deleted");

      if (editingId === address._id) {
        cancelEdit();
      }
    } catch (error) {
      toast.error(error?.message || "Could not delete the address");
    }
  };

  const makeDefault = async (address) => {
    try {
      await updateAddress.mutateAsync({
        addressId: address._id,
        isDefault: true,
      });
      toast.success("Default address updated");
    } catch (error) {
      toast.error(error?.message || "Could not update the default address");
    }
  };

  return (
    <section
      aria-labelledby="saved-addresses-title"
      className="rounded-lg bg-white p-6 shadow-md"
    >
      <h2 id="saved-addresses-title" className="mb-4 text-xl font-semibold">
        Saved addresses
      </h2>

      {isPending && <Loader message="Loading addresses…" />}

      {isError && (
        <ErrorState
          message="Unable to load your saved addresses."
          onRetry={() => refetch()}
        />
      )}

      {!isPending && !isError && addresses.length === 0 && (
        <p className="mb-4 text-sm text-slate-500">
          No saved addresses yet. Add one below to speed up checkout.
        </p>
      )}

      {addresses.length > 0 && (
        <ul className="mb-6 space-y-3">
          {addresses.map((address) => (
            <li
              key={address._id}
              className="rounded border border-slate-200 p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {addressName(address)}
                    {address.isDefault && (
                      <span className="ml-2 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">
                        Default
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-slate-600">
                    {address.fullName} · {address.phone}
                  </p>
                  <p className="text-sm text-slate-600">
                    {address.address}, {address.city}
                    {address.postalCode ? ` ${address.postalCode}` : ""}
                  </p>
                  <p className="text-sm text-slate-600">{address.country}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!address.isDefault && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Make ${addressName(address)} the default address`}
                      onClick={() => makeDefault(address)}
                    >
                      Make default
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Edit ${addressName(address)}`}
                    onClick={() => startEdit(address)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    aria-label={`Delete ${addressName(address)}`}
                    onClick={() => remove(address)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {atLimit && !editingId ? (
        <p className="text-sm text-slate-500">
          You can save up to {MAX_ADDRESSES} addresses. Delete one to add
          another.
        </p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <h3 className="mb-4 text-lg font-semibold">
            {editingId ? "Edit address" : "Add an address"}
          </h3>

          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="address-label">Label (optional)</label>
              <Input
                id="address-label"
                {...register("label")}
                placeholder="Home, Office…"
              />
            </div>

            <div>
              <label htmlFor="address-full-name">Full name</label>
              <Input
                id="address-full-name"
                autoComplete="name"
                {...register("fullName", {
                  required: "Full name is required",
                })}
                placeholder="Full name"
              />
              {errors.fullName && (
                <p className="text-sm text-red-700">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="address-phone">Phone</label>
              <Input
                id="address-phone"
                autoComplete="tel"
                {...register("phone", {
                  required: "Phone number is required",
                })}
                placeholder="Phone"
              />
              {errors.phone && (
                <p className="text-sm text-red-700">{errors.phone.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="address-country">Country</label>
              <Input
                id="address-country"
                autoComplete="country-name"
                {...register("country", {
                  required: "Country is required",
                })}
                placeholder="Country"
              />
              {errors.country && (
                <p className="text-sm text-red-700">{errors.country.message}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="address-line">Address</label>
              <Input
                id="address-line"
                autoComplete="street-address"
                {...register("address", {
                  required: "Address is required",
                })}
                placeholder="Street address"
              />
              {errors.address && (
                <p className="text-sm text-red-700">{errors.address.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="address-city">City</label>
              <Input
                id="address-city"
                autoComplete="address-level2"
                {...register("city", { required: "City is required" })}
                placeholder="City"
              />
              {errors.city && (
                <p className="text-sm text-red-700">{errors.city.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="address-postal-code">Postal code</label>
              <Input
                id="address-postal-code"
                autoComplete="postal-code"
                {...register("postalCode")}
                placeholder="Postal code"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              {saving
                ? "Saving…"
                : editingId
                  ? "Update address"
                  : "Save address"}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={cancelEdit}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
};

export default AddressBook;
