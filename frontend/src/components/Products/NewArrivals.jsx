import { useNewArrivals } from "@/hooks/useProducts";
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
        {isPending && (
          <p role="status" className="text-center text-slate-600">
            Loading new arrivals…
          </p>
        )}

        {isError && (
          <p role="alert" className="text-center text-red-500">
            Unable to load new arrivals right now.
          </p>
        )}

        {!isPending && !isError && newArrivals.length === 0 && (
          <p className="text-center text-slate-600">
            No new arrivals yet. Check back soon.
          </p>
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
