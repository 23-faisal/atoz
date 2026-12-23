import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import SortOptions from "@/components/Products/SortOptions";
import ProductGrid from "@/components/Products/ProductGrid";
import FilterSidebar from "@/components/Products/FilterSidebar";
import Pagination from "@/components/Products/Pagination";
import ErrorState from "@/components/Common/ErrorState";
import EmptyState from "@/components/Common/EmptyState";
import Loader from "@/components/Common/Loader";
import { useProductPage, useProductFacets } from "@/hooks/useProducts";
import { buildFacetQuery, buildProductQuery } from "@/lib/productQuery";

const CollectionPage = () => {
  const { collection } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const query = useMemo(
    () => buildProductQuery(collection, searchParams),
    [collection, searchParams]
  );

  const facetQuery = useMemo(() => buildFacetQuery(query), [query]);

  const {
    data: productPageData,
    isPending,
    isError,
    refetch,
  } = useProductPage(query);

  const { data: facets } = useProductFacets(facetQuery);

  const products = productPageData?.products ?? [];
  const currentPage = productPageData?.page ?? 1;
  const totalPages = productPageData?.totalPages ?? 0;

  const isAllCollections = !collection || collection.toLowerCase() === "all";

  const handlePageChange = (nextPage) => {
    const safePage = Math.min(
      Math.max(nextPage, 1),
      Math.max(totalPages, 1)
    );

    if (safePage === currentPage) {
      return;
    }

    const params = new URLSearchParams(searchParams);

    if (safePage > 1) {
      params.set("page", String(safePage));
    } else {
      params.delete("page");
    }

    setSearchParams(params, {
      replace: true,
      preventScrollReset: true,
    });
  };

  return (
    <div className="flex flex-col lg:flex-row container mx-auto">
      {/* filter sidebar  */}

      <div>
        <FilterSidebar facets={facets} />
      </div>

      {/* all collection */}

      <div className="flex-grow p-4">
        <h1 className="text-2xl uppercase mb-4 ">
          {isAllCollections ? "All Collection" : `${collection} Collection`}
        </h1>

        <SortOptions />

        {/* Product Grid */}

        {isPending && <Loader message="Loading products…" />}

        {isError && (
          <ErrorState
            message="Unable to load products right now."
            onRetry={() => refetch()}
          />
        )}

        {!isPending && !isError && products.length === 0 && (
          <EmptyState message="No products match these filters." />
        )}

        {!isPending && !isError && products.length > 0 && (
          <ProductGrid products={products} />
        )}

        {!isPending && !isError && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        )}
      </div>

      {/*  */}
    </div>
  );
};

export default CollectionPage;
