import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import EmptyState from "../Common/EmptyState";
import CouponForm from "./CouponForm";
import { useAddresses } from "@/hooks/useAddresses";
import { useCreateOrder } from "@/hooks/useOrders";
import { useCreatePaymentSession } from "@/hooks/usePayments";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

const PENDING_PAYMENT_KEY = "atoz:pending-payment-order";

const readPendingPaymentOrder = () => {
  try {
    return window.sessionStorage.getItem(PENDING_PAYMENT_KEY);
  } catch {
    return null;
  }
};

const rememberPendingPaymentOrder = (orderId) => {
  try {
    window.sessionStorage.setItem(PENDING_PAYMENT_KEY, orderId);
  } catch {
    // Private browsing can block storage; the flow still works in this tab.
  }
};

const clearPendingPaymentOrder = () => {
  try {
    window.sessionStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
};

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

const CheckOut = ({
  redirectToGateway = (url) => window.location.assign(url),
}) => {
  const user = useAuthStore((state) => state.user);
  const { data: savedAddresses = [] } = useAddresses({
    enabled: Boolean(user),
  });
  const products = useCartStore((state) => state.cart.products);
  const totalPrice = useCartStore((state) => state.cart.totalPrice);
  const fetchCart = useCartStore((state) => state.fetchCart);

  const { mutateAsync } = useCreateOrder();
  const { mutateAsync: startPaymentSession } = useCreatePaymentSession();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [placedOrder, setPlacedOrder] = useState(null);
  const [submitError, setSubmitError] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [isStartingPayment, setIsStartingPayment] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState(readPendingPaymentOrder);
  const [coupon, setCoupon] = useState(null);

  // The gateway returns with `?payment=success|failed|cancelled`.
  const paymentReturnStatus = searchParams.get("payment");

  useEffect(() => {
    if (paymentReturnStatus !== "success") {
      return;
    }

    // The IPN confirms the payment; the browser no longer needs the order id.
    clearPendingPaymentOrder();
    setPendingOrderId(null);
  }, [paymentReturnStatus]);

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

  const startPayment = async (orderId) => {
    setPaymentError("");
    setIsStartingPayment(true);

    try {
      const session = await startPaymentSession(orderId);
      const gatewayUrl = session?.payment?.gatewayUrl;

      if (!gatewayUrl) {
        throw new Error("The payment provider did not return a checkout URL");
      }

      rememberPendingPaymentOrder(orderId);
      setPendingOrderId(orderId);
      redirectToGateway(gatewayUrl);
    } catch (error) {
      const message = error?.message || "Could not start the online payment";
      setPaymentError(message);
      toast.error(message);
    } finally {
      setIsStartingPayment(false);
    }
  };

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
        payment: { method: paymentMethod },
        // The backend re-validates the code; only its result is trusted.
        ...(coupon ? { couponCode: coupon.code } : {}),
      });

      const order = payload?.order ?? null;
      setPlacedOrder(order);
      setCoupon(null);
      toast.success("Order placed successfully!");
      reset();

      // The backend empties the cart when the order is created.
      await fetchCart().catch(() => {
        // The order succeeded; a stale badge is not worth an error.
      });

      if (order && paymentMethod === "sslcommerz") {
        await startPayment(order._id);
      } else if (order) {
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

  if (paymentReturnStatus === "success") {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-xl rounded-lg bg-white p-6 text-center shadow-md">
          <h2 className="mb-4 text-2xl font-bold uppercase">
            Payment received
          </h2>
          <p className="mb-6 text-slate-600" role="status">
            Thank you! Your payment has been submitted to SSLCommerz. Your
            order will show as paid in your order history once the gateway
            confirms it.
          </p>
          <div className="flex flex-col items-center gap-3">
            <Link className="text-blue-700 underline" to="/profile">
              View my orders
            </Link>
            <Link className="text-blue-700 underline" to="/">
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (
    paymentReturnStatus === "failed" ||
    paymentReturnStatus === "cancelled"
  ) {
    const wasCancelled = paymentReturnStatus === "cancelled";

    return (
      <div className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-xl rounded-lg bg-white p-6 text-center shadow-md">
          <h2 className="mb-4 text-2xl font-bold uppercase">
            Payment not completed
          </h2>
          <p className="mb-4 text-slate-600" role="alert">
            {wasCancelled
              ? "You cancelled the payment. Your order is still waiting for payment."
              : "The payment did not go through. Your order is still waiting for payment."}
          </p>

          {paymentError && (
            <p className="mb-4 text-sm text-red-500">{paymentError}</p>
          )}

          {pendingOrderId && (
            <Button
              className="mb-4 w-full"
              disabled={isStartingPayment}
              onClick={() => startPayment(pendingOrderId)}
            >
              {isStartingPayment ? "Starting payment…" : "Try payment again"}
            </Button>
          )}

          <div className="flex flex-col items-center gap-3">
            <Link className="text-blue-700 underline" to="/profile">
              View my orders
            </Link>
            <Link className="text-blue-700 underline" to="/">
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (placedOrder) {
    const orderNeedsPayment =
      placedOrder.payment?.method === "sslcommerz" &&
      placedOrder.payment?.status !== "paid";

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
          <p className="mb-2">
            Total:{" "}
            <span className="font-semibold">
              {formatPrice(placedOrder.totalPrice)}
            </span>
          </p>
          <p className="mb-6 text-sm text-slate-500">
            Payment:{" "}
            {placedOrder.payment?.method === "sslcommerz"
              ? "Online (SSLCommerz)"
              : "Cash on delivery"}
          </p>

          {orderNeedsPayment && (
            <div className="mb-6">
              {paymentError && (
                <p role="alert" className="mb-3 text-sm text-red-500">
                  {paymentError}
                </p>
              )}
              <Button
                className="w-full"
                disabled={isStartingPayment}
                onClick={() => startPayment(placedOrder._id)}
              >
                {isStartingPayment ? "Starting payment…" : "Pay now"}
              </Button>
              <p className="mt-2 text-sm text-slate-500">
                Your order is saved. You can finish the payment whenever you
                are ready.
              </p>
            </div>
          )}

          <div className="flex flex-col items-center gap-3">
            <Link
              className="text-blue-700 underline"
              to={`/orders/${placedOrder._id}/confirmation`}
            >
              View order details
            </Link>
            <Link className="text-blue-700 underline" to="/">
              Continue shopping
            </Link>
          </div>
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
                <p className="text-sm text-red-500">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <fieldset className="mb-4">
              <legend className="mb-2 text-lg font-semibold">Payment</legend>
              <label className="mb-2 flex items-center gap-2">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cod"
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                />
                <span>Cash on delivery</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="sslcommerz"
                  checked={paymentMethod === "sslcommerz"}
                  onChange={() => setPaymentMethod("sslcommerz")}
                />
                <span>Pay online (card, bKash, Nagad via SSLCommerz)</span>
              </label>
            </fieldset>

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
                {paymentMethod === "sslcommerz"
                  ? "You will be redirected to SSLCommerz to pay securely. Your order is saved first."
                  : "Cash on delivery. Shipping and taxes are calculated by the server."}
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
