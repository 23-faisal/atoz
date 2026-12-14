import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import EmptyState from "../Common/EmptyState";
import { useCreateOrder } from "@/hooks/useOrders";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const CheckOut = () => {
  const user = useAuthStore((state) => state.user);
  const products = useCartStore((state) => state.cart.products);
  const totalPrice = useCartStore((state) => state.cart.totalPrice);
  const fetchCart = useCartStore((state) => state.fetchCart);

  const { mutateAsync } = useCreateOrder();
  const [placedOrder, setPlacedOrder] = useState(null);
  const [submitError, setSubmitError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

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
        // SSLCommerz is added in Phase 6; orders are cash on delivery for now.
        payment: { method: "cod" },
      });

      setPlacedOrder(payload?.order ?? null);
      toast.success("Order placed successfully!");
      reset();

      // The backend empties the cart when the order is created.
      await fetchCart().catch(() => {
        // The order succeeded; a stale badge is not worth an error.
      });
    } catch (error) {
      const message = error?.message || "Could not place your order";
      setSubmitError(message);
      toast.error(message);
    }
  };

  if (placedOrder) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-xl rounded-lg bg-white p-6 text-center shadow-md">
          <h2 className="mb-4 text-2xl font-bold uppercase">Order placed</h2>
          <p className="mb-4 text-slate-600">
            Thank you! Your order has been created.
          </p>
          <p className="mb-2" role="status">
            Order ID:{" "}
            <span className="font-mono">{placedOrder._id}</span>
          </p>
          <p className="mb-6">
            Total:{" "}
            <span className="font-semibold">
              {formatPrice(placedOrder.totalPrice)}
            </span>
          </p>
          <Link className="text-blue-700 underline" to="/">
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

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
                className="mb-1 w-full rounded-lg bg-slate-100 p-2 text-slate-500"
                placeholder="Email"
              />
            </div>

            <h3 className="mb-4 text-lg font-semibold">Shipping Address</h3>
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
                  <p className="text-sm text-red-500">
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
                  <p className="text-sm text-red-500">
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
                <p className="text-sm text-red-500">{errors.address.message}</p>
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
                  <p className="text-sm text-red-500">{errors.city.message}</p>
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
                  <p className="text-sm text-red-500">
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
                <p className="text-sm text-red-500">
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
                <p className="text-sm text-red-500">{errors.phone.message}</p>
              )}
            </div>

            {submitError && (
              <p role="alert" className="mb-4 text-sm text-red-500">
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
                      />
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
              <div className="flex items-center justify-between pt-4 font-semibold">
                <span>Total</span>
                <span>{formatPrice(totalPrice)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CheckOut;
