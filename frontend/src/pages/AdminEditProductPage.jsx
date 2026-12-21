import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import ProductImageUploader from "@/components/Admin/ProductImageUploader";
import {
  useAdminProduct,
  useCreateProduct,
  useUpdateProduct,
} from "@/hooks/useAdminProduct";

const toNumber = (value) => {
  if (
    value === "" ||
    value === null ||
    value === undefined ||
    (typeof value === "number" && Number.isNaN(value))
  ) {
    return undefined;
  }

  return value;
};

const parseList = (value) =>
  String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const parseImageLines = (value) =>
  String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [url, ...altParts] = line.split("|");
      const altText = altParts.join("|").trim();

      return {
        url: url.trim(),
        ...(altText ? { altText } : {}),
      };
    });

const serializeImageLines = (images) =>
  images
    .map((image) =>
      image.altText ? `${image.url} | ${image.altText}` : image.url
    )
    .join("\n");

const listField = (label) =>
  z
    .string()
    .superRefine((value, ctx) => {
      if (parseList(value).length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `At least one ${label} is required`,
        });
      }
    })
    .transform(parseList);

const imagesField = z
  .string()
  .superRefine((value, ctx) => {
    const images = parseImageLines(value);

    if (images.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one image is required",
      });
      return;
    }

    if (
      images.some(
        (image) => !z.string().url().safeParse(image.url).success
      )
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Each image line needs a valid URL",
      });
    }
  })
  .transform(parseImageLines);

const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  description: z.string().trim().min(1, "Description is required"),
  price: z.preprocess(
    toNumber,
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "Price is required"
            : "Price must be a number",
      })
      .positive("Price must be greater than 0")
  ),
  discountPrice: z.preprocess(
    toNumber,
    z
      .number({
        error: "Discount price must be a number",
      })
      .positive("Discount price must be greater than 0")
      .optional()
  ),
  countInStock: z.preprocess(
    toNumber,
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "Stock is required"
            : "Stock must be a number",
      })
      .int("Stock must be a whole number")
      .min(0, "Stock cannot be negative")
  ),
  sku: z.string().trim().min(1, "SKU is required"),
  category: z.string().trim().min(1, "Category is required"),
  brand: z.string().trim().optional(),
  collections: z.string().trim().min(1, "Collection is required"),
  material: z.string().trim().optional(),
  gender: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.enum(["Men", "Women", "Unisex"]).optional()
  ),
  sizes: listField("size"),
  colors: listField("color"),
  images: imagesField,
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

const EMPTY_FORM = {
  name: "",
  description: "",
  price: "",
  discountPrice: "",
  countInStock: "",
  sku: "",
  category: "",
  brand: "",
  collections: "",
  material: "",
  gender: "",
  sizes: "",
  colors: "",
  images: "",
  isPublished: false,
  isFeatured: false,
};

const productToFormValues = (product) => ({
  ...EMPTY_FORM,
  name: product.name ?? "",
  description: product.description ?? "",
  price: product.price ?? "",
  discountPrice: product.discountPrice ?? "",
  countInStock: product.countInStock ?? "",
  sku: product.sku ?? "",
  category: product.category ?? "",
  brand: product.brand ?? "",
  collections: product.collections ?? "",
  material: product.material ?? "",
  gender: product.gender ?? "",
  sizes: Array.isArray(product.sizes) ? product.sizes.join(", ") : "",
  colors: Array.isArray(product.colors) ? product.colors.join(", ") : "",
  images: Array.isArray(product.images)
    ? product.images
        .map((image) =>
          image.altText ? `${image.url} | ${image.altText}` : image.url
        )
        .join("\n")
    : "",
  isPublished: Boolean(product.isPublished),
  isFeatured: Boolean(product.isFeatured),
});

const AdminEditProductPage = () => {
  const { productId } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(productId);
  const {
    data: product,
    isPending,
    isError,
    error,
    refetch,
  } = useAdminProduct(productId);
  const { mutateAsync: createProduct, isPending: isCreating } =
    useCreateProduct();
  const { mutateAsync: updateProduct, isPending: isUpdating } =
    useUpdateProduct();
  const isSaving = isCreating || isUpdating;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    if (isEdit && product) {
      reset(productToFormValues(product));
    }
  }, [isEdit, product, reset]);

  const onSubmit = async (data) => {
    const payload = {
      name: data.name,
      description: data.description,
      price: data.price,
      discountPrice: data.discountPrice,
      countInStock: data.countInStock,
      sku: data.sku,
      category: data.category,
      brand: data.brand,
      collections: data.collections,
      material: data.material,
      gender: data.gender,
      sizes: data.sizes,
      colors: data.colors,
      images: data.images,
      isPublished: Boolean(data.isPublished),
      isFeatured: Boolean(data.isFeatured),
    };

    try {
      if (isEdit) {
        const result = await updateProduct({ productId, product: payload });
        toast.success("Product updated successfully");

        if (result?.product) {
          reset(productToFormValues(result.product));
        }
      } else {
        await createProduct(payload);
        toast.success("Product created successfully");
        navigate("/admin/products");
      }
    } catch (err) {
      toast.error(
        err?.message ||
          (isEdit
            ? "Could not update the product"
            : "Could not create the product")
      );
    }
  };

  const imageLines = parseImageLines(watch("images"));
  const showLoader = isEdit && isPending;
  const showError = isEdit && isError;
  const showNotFound = isEdit && !isPending && !isError && !product;
  const showForm = !isEdit || (!isPending && !isError && Boolean(product));

  return (
    <div className="mx-auto max-w-3xl p-4 shadow-md rounded md:p-6">
      <div className="mb-6">
        <Link
          to="/admin/products"
          className="text-sm text-slate-600 hover:underline"
        >
          ← Back to products
        </Link>
        <h1 className="mt-2 text-2xl font-bold md:text-3xl">
          {isEdit ? "Edit Product" : "Add Product"}
        </h1>
      </div>

      {showLoader && <Loader message="Loading product…" />}

      {showError && (
        <ErrorState
          message={error?.message || "Could not load the product"}
          onRetry={refetch}
        />
      )}

      {showNotFound && (
        <ErrorState
          message="Product not found"
          onRetry={refetch}
          retryLabel="Reload"
        />
      )}

      {showForm && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="mb-4">
            <Label htmlFor="product-name">Product Name</Label>
            <Input
              id="product-name"
              type="text"
              placeholder="Product Name"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-sm text-red-700">{errors.name.message}</p>
            )}
          </div>

          <div className="mb-4">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              rows={4}
              placeholder="Product description"
              {...register("description")}
            />
            {errors.description && (
              <p className="text-sm text-red-700">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="product-price">Price</Label>
              <Input
                id="product-price"
                type="number"
                step="0.01"
                placeholder="Price"
                {...register("price", { valueAsNumber: true })}
              />
              {errors.price && (
                <p className="text-sm text-red-700">{errors.price.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="product-discount-price">Discount Price</Label>
              <Input
                id="product-discount-price"
                type="number"
                step="0.01"
                placeholder="Optional"
                {...register("discountPrice", { valueAsNumber: true })}
              />
              {errors.discountPrice && (
                <p className="text-sm text-red-700">
                  {errors.discountPrice.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="product-stock">Stock</Label>
              <Input
                id="product-stock"
                type="number"
                step="1"
                placeholder="Stock"
                {...register("countInStock", { valueAsNumber: true })}
              />
              {errors.countInStock && (
                <p className="text-sm text-red-700">
                  {errors.countInStock.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="product-sku">SKU</Label>
              <Input
                id="product-sku"
                type="text"
                placeholder="SKU"
                {...register("sku")}
              />
              {errors.sku && (
                <p className="text-sm text-red-700">{errors.sku.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="product-category">Category</Label>
              <Input
                id="product-category"
                type="text"
                placeholder="e.g. Shirts"
                {...register("category")}
              />
              {errors.category && (
                <p className="text-sm text-red-700">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="product-brand">Brand</Label>
              <Input
                id="product-brand"
                type="text"
                placeholder="Optional"
                {...register("brand")}
              />
              {errors.brand && (
                <p className="text-sm text-red-700">{errors.brand.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="product-collection">Collection</Label>
              <Input
                id="product-collection"
                type="text"
                placeholder="e.g. Summer"
                {...register("collections")}
              />
              {errors.collections && (
                <p className="text-sm text-red-700">
                  {errors.collections.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="product-material">Material</Label>
              <Input
                id="product-material"
                type="text"
                placeholder="Optional"
                {...register("material")}
              />
              {errors.material && (
                <p className="text-sm text-red-700">
                  {errors.material.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="product-gender">Gender</Label>
              <select
                id="product-gender"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                {...register("gender")}
              >
                <option value="">Not specified</option>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="Unisex">Unisex</option>
              </select>
              {errors.gender && (
                <p className="text-sm text-red-700">{errors.gender.message}</p>
              )}
            </div>
          </div>

          <div className="mb-4">
            <Label htmlFor="product-sizes">Sizes (comma-separated)</Label>
            <Input
              id="product-sizes"
              type="text"
              placeholder="e.g. S, M, L"
              {...register("sizes")}
            />
            {errors.sizes && (
              <p className="text-sm text-red-700">{errors.sizes.message}</p>
            )}
          </div>

          <div className="mb-4">
            <Label htmlFor="product-colors">Colors (comma-separated)</Label>
            <Input
              id="product-colors"
              type="text"
              placeholder="e.g. Red, Blue, Green"
              {...register("colors")}
            />
            {errors.colors && (
              <p className="text-sm text-red-700">{errors.colors.message}</p>
            )}
          </div>

          <div className="mb-4">
            <Label htmlFor="product-images">
              Image URLs (one per line, optional alt text after |)
            </Label>
            <Textarea
              id="product-images"
              rows={4}
              placeholder="https://example.com/image.jpg | Front view"
              {...register("images")}
            />
            {errors.images && (
              <p className="text-sm text-red-700">{errors.images.message}</p>
            )}

            <ProductImageUploader
              images={imageLines}
              onChange={(nextImages) =>
                setValue("images", serializeImageLines(nextImages), {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </div>

          <div className="mb-6 flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" {...register("isPublished")} />
              Published
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" {...register("isFeatured")} />
              Featured
            </label>
          </div>

          <Button type="submit" className="w-full" disabled={isSaving}>
            {isSaving
              ? "Saving…"
              : isEdit
                ? "Update Product"
                : "Create Product"}
          </Button>
        </form>
      )}
    </div>
  );
};

export default AdminEditProductPage;
