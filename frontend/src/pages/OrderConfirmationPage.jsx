import { Link, useParams } from "react-router-dom";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import RefundBadge from "@/components/Orders/RefundBadge";
import { useOrder } from "@/hooks/useOrders";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const formatDate = (value) => {
  if (!value) {
    return "Unknown date";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
};

const statusStyles = {
  pending: "bg-amber-100 text-amber-700",
  processing: "bg-blue-100 text-blue-700",
  shipped: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const paymentLabels = {
  cod: "Cash on delivery",
  sslcommerz: "Online (SSLCommerz)",
};

const paymentStatusStyles = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
  refunded: "bg-slate-100 text-slate-700",
};

const BackLinks = () => (
  <div className="flex flex-col items-center gap-3">
    <Link className="text-blue-700 underline" to="/profile">
      View my orders
    </Link>
    <Link className="text-blue-700 underline" to="/">
      Continue shopping
    </Link>
  </div>
);

const OrderConfirmationPage = () => {
  const { orderId } = useParams();
  const { data: order, isPending, isError, error, refetch } = useOrder(orderId);

  if (isPending) {
    return <Loader message="Loading your order…" />;
  }

  if (isError && error?.status === 404) {
    return (
      <div className="container mx-auto px-4 py-8">
        <EmptyState message="We could not find that order." />
        <BackLinks />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={error?.message || "Could not load your order"}
        onRetry={refetch}
      />
    );
  }

  if (!order) {
    return (
      <div className="container mx-auto px-4 py-8">
        <EmptyState message="We could not find that order." />
        <BackLinks />
      </div>
    );
  }

  const status = order.status ?? "pending";
  const paymentMethod = order.payment?.method ?? "cod";
  const paymentStatus = order.payment?.status ?? "pending";
  const items = Array.isArray(order.items) ? order.items : [];
  const address = order.shippingAddress ?? {};

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 text-center">
          <h1 className="mb-2 text-2xl font-bold uppercase sm:text-3xl">
            Order confirmation
          </h1>
          <p className="text-slate-600">
            Thank you! Your order has been placed.
          </p>
          <p className="mt-2 font-mono text-sm text-slate-500" role="status">
            Order ID: {order._id}
          </p>
        </div>

        <section
          aria-labelledby="order-summary-heading"
          className="mb-6 rounded-lg bg-white p-6 shadow-md"
        >
          <h2 id="order-summary-heading" className="mb-4 text-lg font-semibold">
            Order summary
          </h2>

          <div className="mb-4 grid grid-cols-1 gap-2 text-sm text-slate-600 sm:grid-cols-2">
            <p>
              <span className="font-medium text-slate-700">Placed:</span>{" "}
              {formatDate(order.createdAt)}
            </p>
            <p>
              <span className="font-medium text-slate-700">Status:</span>{" "}
              <span
                className={`rounded-full px-2 py-1 text-xs ${
                  statusStyles[status] ?? statusStyles.pending
                }`}
              >
                {status}
              </span>
            </p>
            <p>
              <span className="font-medium text-slate-700">Payment:</span>{" "}
              {paymentLabels[paymentMethod] ?? paymentMethod}
            </p>
            <p>
              <span className="font-medium text-slate-700">
                Payment status:
              </span>{" "}
              <span
                className={`rounded-full px-2 py-1 text-xs ${
                  paymentStatusStyles[paymentStatus] ??
                  paymentStatusStyles.pending
                }`}
              >
                {paymentStatus}
              </span>
              <RefundBadge order={order} className="ml-2" />
            </p>
          </div>

          {items.length === 0 ? (
            <EmptyState message="This order has no items." className="my-6" />
          ) : (
            <ul className="divide-y">
              {items.map((item, index) => (
                <li
                  key={`${item.productId ?? "item"}-${index}`}
                  className="flex items-center gap-4 py-4"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name ?? "Ordered product"}
                      className="h-16 w-16 rounded object-cover"
                    loading="lazy" decoding="async" />
                  ) : (
                    <div
                      className="h-16 w-16 rounded bg-slate-100"
                      aria-hidden="true"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.name ?? "Product"}</p>
                    <p className="text-sm text-slate-500">
                      {[item.size, item.color].filter(Boolean).join(" · ")}
                      {item.size || item.color ? " · " : ""}
                      Qty: {item.quantity ?? 0}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-medium">{formatPrice(item.price)}</p>
                    <p className="text-sm text-slate-500">
                      {formatPrice(
                        Number(item.price || 0) * Number(item.quantity || 0),
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <dl className="mt-4 space-y-1 border-t pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Items</dt>
              <dd>{formatPrice(order.itemsPrice)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Shipping</dt>
              <dd>{formatPrice(order.shippingPrice)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Tax</dt>
              <dd>{formatPrice(order.taxPrice)}</dd>
            </div>
            {Number(order.discountAmount || 0) > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  Discount
                  {order.couponCode ? ` (${order.couponCode})` : ""}
                </dt>
                <dd>- {formatPrice(order.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatPrice(order.totalPrice)}</dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="shipping-heading"
          className="mb-6 rounded-lg bg-white p-6 shadow-md"
        >
          <h2 id="shipping-heading" className="mb-3 text-lg font-semibold">
            Shipping address
          </h2>
          <address className="not-italic text-slate-600">
            <p className="font-medium text-slate-700">{address.fullName}</p>
            <p>{address.address}</p>
            <p>
              {[address.city, address.postalCode, address.country]
                .filter(Boolean)
                .join(", ")}
            </p>
            {address.phone && <p>{address.phone}</p>}
          </address>
        </section>

        <BackLinks />
      </div>
    </div>
  );
};

export default OrderConfirmationPage;
