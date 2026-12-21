import Hero from "@/components/Layout/Hero";
import ErrorState from "@/components/Common/ErrorState";
import EmptyState from "@/components/Common/EmptyState";
import Loader from "@/components/Common/Loader";
import FeaturedCollection from "@/components/Products/FeaturedCollection";
import FeatureSection from "@/components/Products/FeatureSection";
import GenderBasedCollection from "@/components/Products/GenderBasedCollection";
import NewArrivals from "@/components/Products/NewArrivals";
import ProductGrid from "@/components/Products/ProductGrid";
import { useBestSellers, useProducts } from "@/hooks/useProducts";

const HomePage = () => {
  const womenProductsQuery = useProducts({ gender: "Women", pageSize: 8 });
  const featuredProductsQuery = useProducts({ featured: true, pageSize: 8 });
  const bestSellersQuery = useBestSellers();

  const womenProducts = womenProductsQuery.data ?? [];
  const featuredProducts = featuredProductsQuery.data ?? [];
  const bestSellers = bestSellersQuery.data ?? [];

  return (
    <div>
      <Hero />
      <GenderBasedCollection />
      <NewArrivals />

      {/* Featured products */}

      <div className="mx-4">
        <h2 className="text-3xl text-center font-bold mb-4 py-10">
          Featured Products
        </h2>

        {featuredProductsQuery.isPending && (
          <Loader message="Loading featured products…" />
        )}

        {featuredProductsQuery.isError && (
          <ErrorState
            message="Unable to load featured products right now."
            onRetry={() => featuredProductsQuery.refetch()}
          />
        )}

        {!featuredProductsQuery.isPending &&
          !featuredProductsQuery.isError &&
          featuredProducts.length === 0 && (
            <EmptyState message="No featured products yet. Check back soon." />
          )}

        {!featuredProductsQuery.isPending &&
          !featuredProductsQuery.isError &&
          featuredProducts.length > 0 && (
            <ProductGrid products={featuredProducts} />
          )}
      </div>

      {/* Best seller */}

      <div className="mx-4">
        <h1 className="text-3xl text-center  font-bold mb-4 py-10 ">
          Best Seller
        </h1>

        {bestSellersQuery.isPending && (
          <Loader message="Loading best sellers…" />
        )}

        {bestSellersQuery.isError && (
          <ErrorState
            message="Unable to load best sellers right now."
            onRetry={() => bestSellersQuery.refetch()}
          />
        )}

        {!bestSellersQuery.isPending &&
          !bestSellersQuery.isError &&
          bestSellers.length === 0 && (
            <EmptyState message="No best sellers yet. Check back soon." />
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
          <Loader message="Loading women&apos;s products…" />
        )}

        {womenProductsQuery.isError && (
          <ErrorState
            message="Unable to load women&apos;s products right now."
            onRetry={() => womenProductsQuery.refetch()}
          />
        )}

        {!womenProductsQuery.isPending &&
          !womenProductsQuery.isError &&
          womenProducts.length === 0 && (
            <EmptyState message="No products to show yet." />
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
