import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { formatPrice } from "@/lib/formatPrice";

/**
 * Shared storefront product card.
 *
 * Keeps the image, name, and price treatment identical across grids, the
 * Newest Arrivals slider, and the wishlist. Regular and discounted prices sit
 * on one line, with the regular price struck through when discounted.
 */
const ProductCard = ({ product, children }) => {
  const image = product?.images?.[0];
  const hasDiscount = Boolean(product?.discountPrice);
  const displayPrice = product?.discountPrice ?? product?.price;

  return (
    <article className="group flex h-full flex-col rounded-lg bg-white p-4 shadow-xl shadow-slate-900/15 ring-1 ring-slate-200/70 transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/20 focus-within:-translate-y-1 focus-within:shadow-2xl focus-within:shadow-slate-900/20 dark:shadow-sm dark:shadow-black/40 dark:ring-0 dark:hover:shadow-md dark:hover:shadow-black/50 dark:focus-within:shadow-md">
      <Link
        to={`/product/${product._id}`}
        className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hello-red focus-visible:ring-offset-2"
      >
        <div className="relative mb-4 h-96 w-full overflow-hidden rounded-lg bg-slate-100">
          <img
            src={image?.url}
            alt={image?.altText || product.name}
            className="h-full w-full rounded-lg object-cover transition-transform duration-300 group-hover:scale-105 group-focus-within:scale-105 motion-reduce:transform-none"
            loading="lazy"
            decoding="async"
          />
          <span className="pointer-events-none absolute inset-0 flex items-end justify-center bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent p-4 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none">
            <span className="inline-flex translate-y-2 items-center gap-2 rounded-md bg-hello-red px-4 py-2 text-sm font-medium text-white shadow-lg transition-transform duration-200 group-hover:translate-y-0 group-focus-within:translate-y-0 motion-reduce:transform-none">
              View product
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </span>
        </div>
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
      {children ? <div className="mt-auto pt-4">{children}</div> : null}
    </article>
  );
};

export default ProductCard;
