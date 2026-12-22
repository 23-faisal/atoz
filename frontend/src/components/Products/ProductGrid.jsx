import ProductCard from "./ProductCard";

const ProductGrid = ({ products }) => {
  return (
    <div className="my-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products?.map((product, index) => (
        <ProductCard key={product._id ?? index} product={product} />
      ))}
    </div>
  );
};

export default ProductGrid;
