import { useState } from "react";
import { ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import WishlistButton from "@/components/Wishlist/WishlistButton";
import { formatPrice } from "@/lib/formatPrice";
import useCartStore from "@/store/cartStore";

/**
 * Shared storefront product card.
 *
 * Keeps the image, name, price, quick add-to-cart, and wishlist treatment
 * identical across storefront grids and the wishlist. Regular and discounted
 * prices sit on one line, with the regular price struck through when
 * discounted.
 */
const ProductCard = ({ product, children }) => {
  const addItem = useCartStore((state) => state.addItem);
  const [isAdding, setIsAdding] = useState(false);

  const image = product?.images?.[0];
  const hasDiscount = Boolean(product?.discountPrice);
  const displayPrice = product?.discountPrice ?? product?.price;
  const outOfStock = product?.countInStock === 0;

  const handleAddToCart = async () => {
    if (isAdding || outOfStock) {
      return;
    }

    setIsAdding(true);

    try {
      await addItem({
        productId: product._id,
        name: product.name,
        image: image?.url ?? "",
        price: displayPrice,
        size: product.sizes?.[0] ?? "",
        color: product.colors?.[0] ?? "",
        quantity: 1,
      });

      toast.success("Product added to the cart successfully!", {
        duration: 2000,
      });
    } catch (error) {
      toast.error(
        error?.message || "Could not add this product to the cart",
        {
          duration: 3000,
        }
      );
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <article className="group flex h-full flex-col rounded-lg bg-white p-4 shadow-xl shadow-slate-900/15 ring-1 ring-slate-200/70 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/20 focus-within:-translate-y-1 focus-within:shadow-2xl focus-within:shadow-slate-900/20 dark:shadow-sm dark:shadow-black/40 dark:ring-0 dark:hover:shadow-md dark:hover:shadow-black/50 dark:focus-within:shadow-md">
      <div className="relative mb-4 h-96 w-full overflow-hidden rounded-lg bg-slate-100">
        <Link
          to={`/product/${product._id}`}
          aria-label="View product image"
          className="block h-full w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hello-red"
        >
          <img
            src={image?.url}
            alt={image?.altText || product.name}
            className="h-full w-full rounded-lg object-cover transition-transform duration-300 group-hover:scale-105 group-focus-within:scale-105 motion-reduce:transform-none"
            loading="lazy"
            decoding="async"
          />
        </Link>
        <WishlistButton
          productId={product._id}
          productName={product.name}
          iconOnly
          className="absolute right-3 top-3 z-10 opacity-100 shadow-md transition-opacity duration-200 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 motion-reduce:transition-none"
        />
      </div>

      <div className="flex flex-1 items-start justify-between gap-3">
        <Link
          to={`/product/${product._id}`}
          className="min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hello-red focus-visible:ring-offset-2"
        >
          <h3 className="mb-2 text-sm font-medium sm:text-base">
            {product.name}
          </h3>
          <p className="flex items-center gap-3 whitespace-nowrap text-sm font-medium tracking-tighter text-slate-500">
            {hasDiscount ? (
              <span className="line-through">{formatPrice(product.price)}</span>
            ) : null}
            <span>{formatPrice(displayPrice)}</span>
          </p>
        </Link>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isAdding || outOfStock}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-hello-red px-2.5 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-hello-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hello-red focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {outOfStock ? "Out of stock" : isAdding ? "Adding…" : "Add to cart"}
          </span>
        </button>
      </div>

      {children ? <div className="mt-auto pt-4">{children}</div> : null}
    </article>
  );
};

export default ProductCard;
