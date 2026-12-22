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
    <article className="flex h-full flex-col rounded-lg bg-white p-4 shadow-sm">
      <Link to={`/product/${product._id}`} className="block">
        <div className="mb-4 h-96 w-full">
          <img
            src={image?.url}
            alt={image?.altText || product.name}
            className="h-full w-full rounded-lg object-cover"
            loading="lazy"
            decoding="async"
          />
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
