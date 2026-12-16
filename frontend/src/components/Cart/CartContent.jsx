import { FiTrash } from "react-icons/fi";
import EmptyState from "../Common/EmptyState";
import ErrorState from "../Common/ErrorState";
import Loader from "../Common/Loader";
import useCartStore from "@/store/cartStore";

const formatPrice = (value) => `$ ${Number(value || 0).toLocaleString()}`;

const CartContent = () => {
  const products = useCartStore((state) => state.cart.products);
  const totalPrice = useCartStore((state) => state.cart.totalPrice);
  const loading = useCartStore((state) => state.loading);
  const mutating = useCartStore((state) => state.mutating);
  const error = useCartStore((state) => state.error);
  const fetchCart = useCartStore((state) => state.fetchCart);
  const updateItem = useCartStore((state) => state.updateItem);
  const removeItem = useCartStore((state) => state.removeItem);

  const handleQuantity = (lineId, quantity) => {
    updateItem(lineId, quantity).catch(() => {
      // The store already recorded the error and rolled the line back.
    });
  };

  const handleRemove = (lineId) => {
    removeItem(lineId).catch(() => {
      // The store already recorded the error and restored the line.
    });
  };

  const handleRetry = () => {
    fetchCart().catch(() => {
      // The store already recorded the error.
    });
  };

  if (loading && products.length === 0) {
    return <Loader message="Loading your cart…" />;
  }

  if (error && products.length === 0) {
    return <ErrorState message={error} onRetry={handleRetry} />;
  }

  if (products.length === 0) {
    return <EmptyState message="Your cart is empty." />;
  }

  return (
    <div>
      {error && (
        <p role="alert" className="mb-4 text-sm text-red-500">
          {error}
        </p>
      )}

      {products.map((product) => (
        <div
          className="flex items-start justify-between py-4 border-b"
          key={product._id}
        >
          <div className="flex items-start">
            {product.image ? (
              <img
                className="w-20 h-24 object-cover mr-4 rounded"
                src={product.image}
                alt={product.name}
              loading="lazy" decoding="async" />
            ) : (
              <div
                className="w-20 h-24 mr-4 rounded bg-slate-100"
                aria-hidden="true"
              />
            )}
            <div>
              <h3>{product.name}</h3>
              <p className="text-sm text-slate-500">
                {product.size} | {product.color}
              </p>
              <div className="flex items-center mt-2">
                <button
                  type="button"
                  aria-label={`Decrease ${product.name} quantity`}
                  className="border rounded px-2 py-1 text-xl font-medium disabled:opacity-50"
                  disabled={mutating || product.quantity <= 1}
                  onClick={() =>
                    handleQuantity(product._id, product.quantity - 1)
                  }
                >
                  -
                </button>
                <span className="mx-4">{product.quantity}</span>
                <button
                  type="button"
                  aria-label={`Increase ${product.name} quantity`}
                  className="border rounded px-2 py-1 text-xl font-medium disabled:opacity-50"
                  disabled={mutating}
                  onClick={() =>
                    handleQuantity(product._id, product.quantity + 1)
                  }
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <div>
            <p>{formatPrice(product.price * product.quantity)}</p>
            <button
              type="button"
              aria-label={`Remove ${product.name}`}
              onClick={() => handleRemove(product._id)}
            >
              <FiTrash className="h-6 w-6 mt-2 text-red-500" />
            </button>
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between pt-4 font-medium">
        <span>Subtotal</span>
        <span>{formatPrice(totalPrice)}</span>
      </div>
    </div>
  );
};

export default CartContent;
