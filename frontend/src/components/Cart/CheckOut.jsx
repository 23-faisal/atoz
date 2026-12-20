import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import EmptyState from "../Common/EmptyState";
import CouponForm from "./CouponForm";
import { useAddresses } from "@/hooks/useAddresses";
import { useCreateOrder } from "@/hooks/useOrders";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

/**
 * Copy a saved address into the checkout form. The form splits the full name
 * into the two fields the shipping form already uses.
 */
const fillAddressForm = (setValue, address) => {
  const nameParts = (address.fullName || "").trim().split(/\s+/);
  const firstName = nameParts.shift() ?? "";

  const values = {
    firstName,
    lastName: nameParts.join(" "),
    address: address.address ?? "",
    city: address.city ?? "",
    postalCode: address.postalCode ?? "",
    country: address.country || "Bangladesh",
    phone: address.phone ?? "",
  };

  Object.entries(values).forEach(([field, value]) => {
    setValue(field, value, { shouldValidate: true });
  });
};

const CheckOut = () => {
  const user = useAuthStore((state) => state.user);
  const { data: savedAddresses = [] } = useAddresses({
    enabled: Boolean(user),
  });
  const products = useCartStore((state) => state.cart.products);
  const totalPrice = useCartStore((state) => state.cart.totalPrice);
  const fetchCart = useCartStore((state) => state.fetchCart);

  const { mutateAsync } = useCreateOrder();
  const navigate = useNavigate();

  const [submitError, setSubmitError] = useState("");
  const [coupon, setCoupon] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm();

  // Prefill from the default address once; later edits and refetches must not
  // overwrite what the customer is typing.
  const autoFilledAddress = useRef(false);

  useEffect(() => {
    if (autoFilledAddress.current || savedAddresses.length === 0) {
      return;
    }

    autoFilledAddress.current = true;
    const preferred =
      savedAddresses.find((address) => address.isDefault) ?? savedAddresses[0];
    fillAddressForm(setValue, preferred);
  }, [savedAddresses, setValue]);

  const onSubmit = async (data) => {
    setSubmitError("");

    try {
      const payload = await mutateAsync({
        shippingAddress: {
          fullName: `${data.firstName} ${data.lastName}`.trim(),
          phone: data.phone,
          address: data.address,
          city: data.city,
          postalCode: data.postalCode,
          country: data.country,
        },
        payment: { method: "cod" },
        // The backend re-validates the code; only its result is trusted.
        ...(coupon ? { couponCode: coupon.code } : {}),
      });

      const order = payload?.order ?? null;
      setCoupon(null);
      toast.success("Order placed successfully!");
      reset();

      // The backend empties the cart when the order is created.
      await fetchCart().catch(() => {
        // The order succeeded; a stale badge is not worth an error.
      });

      if (order) {
        // Keep the summary on its own route so a refresh or a later visit
        // from "My orders" shows the same details.
        navigate(`/orders/${order._id}/confirmation`);
      }
    } catch (error) {
      const message = error?.message || "Could not place your order";
      setSubmitError(message);
      toast.error(message);
    }
  };

  const isEmpty = products.length === 0;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Section - Checkout Form */}
        <div className="rounded-lg bg-white p-6 shadow-md">
          <h2 className="mb-4 text-2xl font-bold uppercase">Checkout</h2>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <h3 className="mb-4 text-lg font-semibold">Contact Details</h3>
            <div className="mb-4">
              <label htmlFor="checkout-email">Email</label>
              <input
                id="checkout-email"
                disabled
                value={user?.email ?? ""}
                type="email"
                className="mb-1 w-full rounded-lg bg-slate-100 p-2 text-slate-700"
                placeholder="Email"
              />
            </div>

            <h3 className="mb-4 text-lg font-semibold">Shipping Address</h3>

            {savedAddresses.length > 0 && (
              <fieldset className="mb-4">
                <legend className="mb-2 font-semibold">Saved addresses</legend>
                <div className="space-y-2">
                  {savedAddresses.map((address) => (
                    <div
                      key={address._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3"
                    >
                      <div>
                        <p className="font-medium">
                          {address.label || address.fullName}
                          {address.isDefault && (
                            <span className="ml-2 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">
                              Default
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-slate-500">
                          {address.fullName} · {address.address}, {address.city}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`Use ${address.label || address.fullName}`}
                        onClick={() => fillAddressForm(setValue, address)}
                      >
                        Use this address
                      </Button>
                    </div>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label htmlFor="checkout-first-name">First Name</label>
                <Input
                  id="checkout-first-name"
                  {...register("firstName", {
                    required: "First name is required",
                  })}
                  placeholder="First Name"
                />
                {errors.firstName && (
                  <p className="text-sm text-red-700">
                    {errors.firstName.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-last-name">Last Name</label>
                <Input
                  id="checkout-last-name"
                  {...register("lastName", {
                    required: "Last name is required",
                  })}
                  placeholder="Last Name"
                />
                {errors.lastName && (
                  <p className="text-sm text-red-700">
                    {errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="checkout-address">Address</label>
              <Input
                id="checkout-address"
                {...register("address", { required: "Address is required" })}
                placeholder="Address"
              />
              {errors.address && (
                <p className="text-sm text-red-700">{errors.address.message}</p>
              )}
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label htmlFor="checkout-city">City</label>
                <Input
                  id="checkout-city"
                  {...register("city", { required: "City is required" })}
                  placeholder="City"
                />
                {errors.city && (
                  <p className="text-sm text-red-700">{errors.city.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-postal-code">Postal Code</label>
                <Input
                  id="checkout-postal-code"
                  {...register("postalCode", {
                    required: "Postal code is required",
                  })}
                  placeholder="Postal Code"
                />
                {errors.postalCode && (
                  <p className="text-sm text-red-700">
                    {errors.postalCode.message}
                  </p>
                )}
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="checkout-country">Country</label>
              <Input
                id="checkout-country"
                {...register("country", { required: "Country is required" })}
                placeholder="Country"
              />
              {errors.country && (
                <p className="text-sm text-red-700">
                  {errors.country.message}
                </p>
              )}
            </div>

            <div className="mb-4">
              <label htmlFor="checkout-phone">Phone</label>
              <Input
                id="checkout-phone"
                {...register("phone", { required: "Phone number is required" })}
                placeholder="Phone"
              />
              {errors.phone && (
                <p className="text-sm text-red-700">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div className="mb-4">
              <h3 className="mb-2 text-lg font-semibold">Payment</h3>
              <p>Cash on delivery</p>
            </div>

            {submitError && (
              <p role="alert" className="mb-4 text-sm text-red-700">
                {submitError}
              </p>
            )}

            <div className="mt-6">
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || isEmpty}
              >
                {isSubmitting ? "Placing order…" : "Place Order"}
              </Button>
              <p className="mt-2 text-sm text-slate-500">
                Cash on delivery. Shipping and taxes are calculated by the
                server.
              </p>
            </div>
          </form>
        </div>

        {/* Right Section - Order Summary */}
        <div className="rounded-lg bg-white p-6 shadow-md">
          <h2 className="mb-4 text-2xl font-bold uppercase">Order Summary</h2>
          {isEmpty ? (
            <EmptyState message="Your cart is empty." />
          ) : (
            <>
              {products.map((line) => (
                <div
                  key={line._id}
                  className="flex items-start justify-between gap-4 border-b py-3"
                >
                  <div className="flex items-start">
                    {line.image ? (
                      <img
                        className="mr-3 h-20 w-16 rounded object-cover"
                        src={line.image}
                        alt={line.name}
                      loading="lazy" decoding="async" />
                    ) : (
                      <div
                        className="mr-3 h-20 w-16 rounded bg-slate-100"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <p className="font-medium">{line.name}</p>
                      <p className="text-sm text-slate-500">
                        {line.size} | {line.color}
                      </p>
                      <p className="text-sm text-slate-500">
                        Qty: {line.quantity}
                      </p>
                    </div>
                  </div>
                  <p>{formatPrice(line.price * line.quantity)}</p>
                </div>
              ))}
              <CouponForm
                appliedCoupon={coupon}
                onApplied={setCoupon}
                onRemove={() => setCoupon(null)}
              />

              {coupon && (
                <>
                  <div className="flex justify-between pt-4 text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(coupon.itemsPrice ?? totalPrice)}</span>
                  </div>
                  <div className="flex justify-between text-green-700">
                    <span>Discount ({coupon.code})</span>
                    <span>- {formatPrice(coupon.discountAmount)}</span>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-4 font-semibold">
                <span>Total</span>
                <span>{formatPrice(coupon?.totalPrice ?? totalPrice)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CheckOut;
