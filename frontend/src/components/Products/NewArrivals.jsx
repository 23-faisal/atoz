import { useNewArrivals } from "@/hooks/useProducts";
import Loader from "@/components/Common/Loader";
import ErrorState from "@/components/Common/ErrorState";
import EmptyState from "@/components/Common/EmptyState";
import Slider from "../Common/Slider";

const NewArrivals = () => {
  const { data: newArrivals = [], isPending, isError } = useNewArrivals();

  return (
    <section className=" my-10  lg:px-0">
      <div className="container mx-auto text-center mb-10 relative  ">
        <h1 className="text-3xl font-bold mb-4 ">Newest Arrivals</h1>
        <p className="text-lg text-slate-600 mb-8">
          Discover the latest styles straight off the runway, freshly added to
          keep your wardrobe on the cutting edge of fashion.
        </p>
      </div>

      {/* scrollable content */}

      <div className="container mx-auto w-full  ">
        {isPending && <Loader message="Loading new arrivals…" />}

        {isError && <ErrorState message="Unable to load new arrivals right now." />}

        {!isPending && !isError && newArrivals.length === 0 && (
          <EmptyState message="No new arrivals yet. Check back soon." />
        )}

        {!isPending && !isError && newArrivals.length > 0 && (
          <Slider newArrivals={newArrivals} />
        )}
      </div>

      {/*  */}
    </section>
  );
};

export default NewArrivals;
