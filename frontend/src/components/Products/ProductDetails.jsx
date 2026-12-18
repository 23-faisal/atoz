import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../ui/button";
import ProductGrid from "./ProductGrid";
import ProductReviews from "../Reviews/ProductReviews";
import WishlistButton from "../Wishlist/WishlistButton";
import Loader from "@/components/Common/Loader";
import ErrorState from "@/components/Common/ErrorState";
import EmptyState from "@/components/Common/EmptyState";
import { useProduct, useSimilarProducts } from "@/hooks/useProducts";
import useCartStore from "@/store/cartStore";

const ProductDetails = () => {
  const { productId } = useParams();
  const addItem = useCartStore((state) => state.addItem);
  const {
    data: product,
    isPending,
    isError,
    error,
    refetch,
  } = useProduct(productId);
  const { data: similarProducts = [] } = useSimilarProducts(productId);

  const firstImageUrl = product?.images?.[0]?.url ?? "";

  const [mainImage, setMainImage] = useState(firstImageUrl);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [isButtonDisable, setIsButtonDisable] = useState(false);

  // Reset the selection when navigating to another product.
  useEffect(() => {
    setMainImage(firstImageUrl);
    setSelectedSize("");
    setSelectedColor("");
    setQuantity(1);
  }, [firstImageUrl]);

  const handleQuantityChange = (action) => {
    if (action === "plus") {
      setQuantity((prev) => prev + 1);
    }
    if (action === "minus" && quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  const handleAddToCart = async (e) => {
    e.preventDefault();
    if (!selectedColor || !selectedSize) {
      toast.error(
        "Please select a size and a color before adding to the cart",
        {
          duration: 2000,
        }
      );
      return;
    }

    setIsButtonDisable(true);

    try {
      await addItem({
        productId: product._id,
        name: product.name,
        image: firstImageUrl,
        price: product.discountPrice ?? product.price,
        size: selectedSize,
        color: selectedColor,
        quantity,
      });

      toast.success("Product added to the cart successfully!", {
        duration: 2000,
      });
      setQuantity(1);
    } catch (error) {
      toast.error(
        error?.message || "Could not add this product to the cart",
        {
          duration: 3000,
        }
      );
    } finally {
      setIsButtonDisable(false);
    }
  };

  const similarSection = (title) => (
    <div className="mt-20">
      <h2 className="text-2xl text-center font-medium mb-2">{title}</h2>

      {similarProducts.length > 0 ? (
        <ProductGrid products={similarProducts} />
      ) : (
        <EmptyState message="No similar products available" />
      )}
    </div>
  );

  if (isPending) {
    return (
      <div className="container mx-auto mt-10">
        <Loader message="Loading product…" />
      </div>
    );
  }

  if (isError || !product) {
    const notFound = isError && error?.status === 404;

    return (
      <div className="container mx-auto mt-10">
        {isError && (
          <ErrorState
            message={
              notFound
                ? "Sorry, no product available"
                : "Unable to load this product right now."
            }
            onRetry={notFound ? undefined : () => refetch()}
          />
        )}

        {similarSection("Products you may like")}
      </div>
    );
  }

  const images = product.images ?? [];
  const colors = product.colors ?? [];
  const sizes = product.sizes ?? [];

  return (
    <div className="container mx-auto mt-10">
      <div className="flex flex-col md:flex-row">
        {/* Left Side - Image Thumbnails */}
        <div className="hidden md:flex flex-col mr-6 space-y-4">
          {images.map((image, index) => (
            <img
              onClick={() => setMainImage(image.url)}
              key={image.url ?? index}
              src={image.url}
              alt={image.altText}
              loading="lazy"
              decoding="async"
              className={`${
                image.url === mainImage ? "border-2 border-black" : ""
              } h-20 w-20 object-cover rounded-lg cursor-pointer`}
            />
          ))}
        </div>

        {/* Main Image */}
        <div className="md:w-1/2">
          <div className="mb-4">
            <img
              data-testid="product-main-image"
              src={mainImage || product.images?.[0]?.url}
              alt={product.images?.[0]?.altText || product.name}
              className="w-full h-auto object-cover rounded-lg"
            />
          </div>
        </div>

        {/* Right Side - Product Details */}
        <div className="md:w-1/2 md:ml-10">
          <h1 className="text-2xl md:text-3xl font-semibold mb-2">
            {product.name}
          </h1>

          {product.discountPrice ? (
            <>
              <p className="text-lg text-slate-600 mb-1 line-through">
                $ {product.price}
              </p>
              <p className="text-lg text-slate-600 mb-2">
                $ {product.discountPrice}
              </p>
            </>
          ) : (
            <p className="text-lg text-slate-600 mb-2">$ {product.price}</p>
          )}

          <p className="text-slate-600 mb-4">{product.description}</p>

          {product.isLowStock && (
            <p className="mb-4 text-sm font-medium text-amber-700" role="status">
              Only {product.countInStock} left in stock — order soon.
            </p>
          )}

          {/* Color Selection */}
          <div className="mb-4">
            <p className="text-slate-700">Color: </p>
            <div className="flex gap-2 mt-2">
              {colors.map((color) => (
                <button
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  key={color}
                  aria-label={`Select color ${color}`}
                  aria-pressed={selectedColor === color}
                  className={`h-8 w-8 rounded-full border ${
                    selectedColor === color
                      ? "border-4 border-hello-red"
                      : "border-gray-300"
                  }`}
                  style={{
                    backgroundColor: color.toLowerCase(),
                  }}
                ></button>
              ))}
            </div>
          </div>

          {/* Size Selection */}
          <div className="mb-4">
            <p className="text-slate-700">Sizes: </p>
            <div className="flex gap-2 mt-2">
              {sizes.map((size) => (
                <button
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  key={size}
                  aria-label={`Select size ${size}`}
                  aria-pressed={selectedSize === size}
                  className={`h-8 w-8 rounded border ${
                    selectedSize === size ? "border-hello-red bg-hello-red text-slate-950" : ""
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity Selection */}
          <div className="mb-6">
            <p className="text-slate-700">Quantity: </p>
            <div className="flex items-center space-x-4 mt-2">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => handleQuantityChange("minus")}
                className={`h-8 w-8 rounded bg-slate-200 text-lg border ${
                  quantity < 2 ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                -
              </button>
              <span className="text-lg">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => handleQuantityChange("plus")}
                className="h-8 w-8 rounded bg-slate-200 text-lg border"
              >
                +
              </button>
            </div>
          </div>

          {/* Add to Cart Button */}
          <Button
            onClick={handleAddToCart}
            disabled={isButtonDisable}
            className={`w-full py-1 text-md mb-4 uppercase ${
              isButtonDisable ? "cursor-not-allowed" : ""
            }`}
          >
            {isButtonDisable ? "Adding..." : "Add to Cart"}
          </Button>

          <WishlistButton productId={product._id} className="mb-4 w-full" />

          {/* Product Characteristics */}
          <div className="mt-10 text-slate-700">
            <h3 className="text-xl font-bold mb-4">Characteristics:</h3>
            <table className="w-full text-left text-sm text-slate-600">
              <tbody>
                <tr>
                  <td className="py-1">Brand</td>
                  <td className="py-1">{product.brand}</td>
                </tr>
                <tr>
                  <td className="py-1">Material</td>
                  <td className="py-1">{product.material}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ProductReviews
        productId={product._id}
        rating={product.rating}
        numReviews={product.numReviews}
      />

      {/* You may also like section */}
      {similarSection("You may also like")}
    </div>
  );
};

export default ProductDetails;
