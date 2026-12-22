import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import ProductCard from "@/components/Products/ProductCard";
import { useRemoveFromWishlist, useWishlist } from "@/hooks/useWishlist";

const WishlistPage = () => {
  const { data: products = [], isPending, isError, error, refetch } =
    useWishlist();
  const { mutateAsync: removeItem, isPending: isRemoving } =
    useRemoveFromWishlist();

  const handleRemove = async (productId) => {
    try {
      await removeItem(productId);
      toast.success("Removed from wishlist.");
    } catch (removeError) {
      toast.error(removeError?.message || "Could not remove this product");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-2xl font-bold sm:text-3xl">My Wishlist</h1>
        <Link className="text-blue-700 underline" to="/collections/all">
          Continue shopping
        </Link>
      </div>

      {isPending && <Loader message="Loading your wishlist…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load your wishlist"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && products.length === 0 && (
        <EmptyState message="Your wishlist is empty." />
      )}

      {!isPending && !isError && products.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
          {products.map((product) => (
            <li key={product._id} className="h-full">
              <ProductCard product={product}>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={isRemoving}
                  onClick={() => handleRemove(product._id)}
                >
                  Remove
                </Button>
              </ProductCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default WishlistPage;
