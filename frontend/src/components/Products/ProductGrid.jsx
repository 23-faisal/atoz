
import { Link } from "react-router-dom";

const ProductGrid = ({ products }) => {
   
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 my-10">
      {products?.map((product, index) => (
        <Link to={`/product/${product._id}`} key={product._id ?? index}>
          <div className="bg-white p-4 rounded-lg ">
            <div className="w-full h-96 mb-4">
              <img
                src={product?.images?.[0]?.url}
                alt={product?.images?.[0]?.altText || product.name}
                className="w-full h-full object-cover rounded-lg"
              loading="lazy" decoding="async" />
            </div>
            <h3 className="text-sm sm:text-md mb-2 ">{product.name}</h3>
            <p className="text-slate-500 font-medium text-sm tracking-tighter flex items-center gap-4">
              {product.discountPrice ? (
                <span className="line-through">{product.price}</span>
              ) : null}
              <span>{product.discountPrice ?? product.price}</span>
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
};

export default ProductGrid;
