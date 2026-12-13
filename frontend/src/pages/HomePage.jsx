import Hero from "@/components/Layout/Hero";
import FeaturedCollection from "@/components/Products/FeaturedCollection";
import FeatureSection from "@/components/Products/FeatureSection";
import GenderBasedCollection from "@/components/Products/GenderBasedCollection";
import NewArrivals from "@/components/Products/NewArrivals";
import ProductGrid from "@/components/Products/ProductGrid";
import { useBestSellers, useProducts } from "@/hooks/useProducts";

const HomePage = () => {
  const womenProductsQuery = useProducts({ gender: "Women", pageSize: 8 });
  const bestSellersQuery = useBestSellers();

  const womenProducts = womenProductsQuery.data ?? [];
  const bestSellers = bestSellersQuery.data ?? [];

  return (
    <div>
      <Hero />
      <GenderBasedCollection />
      <NewArrivals />

      {/* Best seller */}

      <div className="mx-4">
        <h1 className="text-3xl text-center  font-bold mb-4 py-10 ">
          Best Seller
        </h1>

        {bestSellersQuery.isPending && (
          <p role="status" className="text-center text-slate-600">
            Loading best sellers…
          </p>
        )}

        {bestSellersQuery.isError && (
          <p role="alert" className="text-center text-red-500">
            Unable to load best sellers right now.
          </p>
        )}

        {!bestSellersQuery.isPending &&
          !bestSellersQuery.isError &&
          bestSellers.length === 0 && (
            <p className="text-center text-slate-600">
              No best sellers yet. Check back soon.
            </p>
          )}

        {!bestSellersQuery.isPending &&
          !bestSellersQuery.isError &&
          bestSellers.length > 0 && <ProductGrid products={bestSellers} />}
      </div>

      <div className="container mx-auto">
        <h2 className="text-3xl text-center font-bold mb-4 ">
          Top Wears for Women
        </h2>

        {womenProductsQuery.isPending && (
          <p role="status" className="text-center text-slate-600">
            Loading women&apos;s products…
          </p>
        )}

        {womenProductsQuery.isError && (
          <p role="alert" className="text-center text-red-500">
            Unable to load women&apos;s products right now.
          </p>
        )}

        {!womenProductsQuery.isPending &&
          !womenProductsQuery.isError &&
          womenProducts.length === 0 && (
            <p className="text-center text-slate-600">
              No products to show yet.
            </p>
          )}

        {!womenProductsQuery.isPending &&
          !womenProductsQuery.isError &&
          womenProducts.length > 0 && (
            <ProductGrid products={womenProducts} />
          )}
      </div>

      <FeaturedCollection />
      <FeatureSection />
    </div>
  );
};

export default HomePage;
