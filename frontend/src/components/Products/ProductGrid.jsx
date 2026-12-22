import ProductCard from "./ProductCard";

const ProductGrid = ({ products }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 my-10">
      {products?.map((product, index) => (
        <ProductCard key={product._id ?? index} product={product} />
      ))}
    </div>
  );
};

export default ProductGrid;
