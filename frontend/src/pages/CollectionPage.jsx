import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import SortOptions from "@/components/Products/SortOptions";
import ProductGrid from "@/components/Products/ProductGrid";
import FilterSidebar from "@/components/Products/FilterSidebar";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/useProducts";
import { buildProductQuery } from "@/lib/productQuery";

const CollectionPage = () => {
  const { collection } = useParams();
  const [searchParams] = useSearchParams();

  const query = useMemo(
    () => buildProductQuery(collection, searchParams),
    [collection, searchParams]
  );

  const {
    data: products = [],
    isPending,
    isError,
    refetch,
  } = useProducts(query);

  const isAllCollections = !collection || collection.toLowerCase() === "all";

  return (
    <div className="flex flex-col lg:flex-row container mx-auto">
      {/* filter sidebar  */}

      <div>
        <FilterSidebar />
      </div>

      {/* all collection */}

      <div className="flex-grow p-4">
        <h1 className="text-2xl uppercase mb-4 ">
          {isAllCollections ? "All Collection" : `${collection} Collection`}
        </h1>

        <SortOptions />

        {/* Product Grid */}

        {isPending && (
          <p role="status" className="text-center text-slate-600 my-10">
            Loading products…
          </p>
        )}

        {isError && (
          <div role="alert" className="text-center my-10">
            <p className="text-red-500 mb-4">
              Unable to load products right now.
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        )}

        {!isPending && !isError && products.length === 0 && (
          <p className="text-center text-slate-600 my-10">
            No products match these filters.
          </p>
        )}

        {!isPending && !isError && products.length > 0 && (
          <ProductGrid products={products} />
        )}
      </div>

      {/*  */}
    </div>
  );
};

export default CollectionPage;
