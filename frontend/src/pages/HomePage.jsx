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

const MAX_HOME_PRODUCTS = 9;

const HomePage = () => {
  const womenProductsQuery = useProducts({
    gender: "Women",
    pageSize: MAX_HOME_PRODUCTS,
  });
  const featuredProductsQuery = useProducts({
    featured: true,
    pageSize: MAX_HOME_PRODUCTS,
  });
  const bestSellersQuery = useBestSellers();

  const womenProducts = (womenProductsQuery.data ?? []).slice(
    0,
    MAX_HOME_PRODUCTS
  );
  const featuredProducts = (featuredProductsQuery.data ?? []).slice(
    0,
    MAX_HOME_PRODUCTS
  );
  const bestSellers = (bestSellersQuery.data ?? []).slice(
    0,
    MAX_HOME_PRODUCTS
  );

  return (
    <div>
      <Hero />
      <GenderBasedCollection />
      <NewArrivals />

      {/* Featured products */}

      <section className="container mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <h2 className="text-3xl text-center font-bold mb-4">
            Featured Products
          </h2>
          <p className="text-lg text-center text-slate-600 mb-8">
            Our hand-picked favourites, chosen for standout style and everyday
            versatility.
          </p>
        </div>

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
      </section>

      {/* Best seller */}

      <section className="container mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <h2 className="text-3xl text-center font-bold mb-4">Best Seller</h2>
          <p className="text-lg text-center text-slate-600 mb-8">
            The pieces everyone keeps coming back for, loved by shoppers and
            styled on repeat.
          </p>
        </div>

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
      </section>

      {/* Top wears for women */}

      <section className="container mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <h2 className="text-3xl text-center font-bold mb-4">
            Top Wears for Women
          </h2>
          <p className="text-lg text-center text-slate-600 mb-8">
            Elevated everyday essentials and statement pieces made for every
            occasion.
          </p>
        </div>

        {womenProductsQuery.isPending && (
          <Loader message="Loading women's products…" />
        )}

        {womenProductsQuery.isError && (
          <ErrorState
            message="Unable to load women's products right now."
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
      </section>

      <FeaturedCollection />
      <FeatureSection />
    </div>
  );
};

export default HomePage;
