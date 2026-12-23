import { useNewArrivals } from "@/hooks/useProducts";
import Loader from "@/components/Common/Loader";
import ErrorState from "@/components/Common/ErrorState";
import EmptyState from "@/components/Common/EmptyState";
import ProductGrid from "./ProductGrid";

const NewArrivals = () => {
  const { data: newArrivals = [], isPending, isError } = useNewArrivals();
  const visibleNewArrivals = newArrivals.slice(0, 9);

  return (
    <section className="container mx-auto px-4 py-10">
      <div className="text-center mb-8">
        <h2 className="text-3xl text-center font-bold mb-4">
          Newest Arrivals
        </h2>
        <p className="text-lg text-center text-slate-600 mb-8">
          Discover the latest styles straight off the runway, freshly added to
          keep your wardrobe on the cutting edge of fashion.
        </p>
      </div>

      <div className="w-full">
        {isPending && <Loader message="Loading new arrivals…" />}

        {isError && <ErrorState message="Unable to load new arrivals right now." />}

        {!isPending && !isError && visibleNewArrivals.length === 0 && (
          <EmptyState message="No new arrivals yet. Check back soon." />
        )}

        {!isPending && !isError && visibleNewArrivals.length > 0 && (
          <ProductGrid products={visibleNewArrivals} />
        )}
      </div>
    </section>
  );
};

export default NewArrivals;
