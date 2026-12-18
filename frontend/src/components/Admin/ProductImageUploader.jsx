import { useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useUploadProductImage } from "@/hooks/useAdminProduct";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const altFromFilename = (name) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim();

/**
 * Upload product images through the admin API and manage the current previews.
 *
 * Files are checked locally for a fast error, but the backend remains the
 * authority on type and size.
 */
const ProductImageUploader = ({ images = [], onChange }) => {
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const { mutateAsync: uploadImage } = useUploadProductImage();

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files ?? []);
    // Reset so selecting the same file again still fires a change event.
    event.target.value = "";

    if (files.length === 0) {
      return;
    }

    setError("");

    if (files.some((file) => !ALLOWED_IMAGE_TYPES.includes(file.type))) {
      setError("Only JPEG, PNG, or WebP images can be uploaded");
      return;
    }

    if (files.some((file) => file.size > MAX_IMAGE_SIZE_BYTES)) {
      setError("Each image must be 5MB or smaller");
      return;
    }

    setUploading(true);
    const uploaded = [];

    try {
      for (const file of files) {
        const result = await uploadImage(file);
        const url = result?.image?.url;

        if (!url) {
          throw new Error("The upload did not return an image URL");
        }

        uploaded.push({ url, altText: altFromFilename(file.name) });
      }

      onChange([...images, ...uploaded]);
    } catch (uploadError) {
      // Keep anything that succeeded before the failure.
      if (uploaded.length > 0) {
        onChange([...images, ...uploaded]);
      }

      setError(uploadError?.message || "Could not upload the image");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (index) => {
    onChange(images.filter((_, imageIndex) => imageIndex !== index));
  };

  return (
    <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-3">
      <Label htmlFor="product-image-upload">Upload images</Label>
      <Input
        id="product-image-upload"
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        multiple
        disabled={uploading}
        onChange={handleFiles}
      />
      <p className="mt-1 text-xs text-slate-500">
        JPEG, PNG, or WebP up to 5MB each.
      </p>

      {uploading && (
        <p role="status" className="mt-2 text-sm text-slate-600">
          Uploading…
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {images.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {images.map((image, index) => (
            <li key={`${image.url}-${index}`}>
              <img
                src={image.url}
                alt={image.altText || "Product image"}
                className="h-20 w-20 rounded object-cover"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-1 w-20"
                disabled={uploading}
                aria-label={`Remove image ${index + 1}`}
                onClick={() => handleRemove(index)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ProductImageUploader;
