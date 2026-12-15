import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useAdminProduct", () => ({
  useAdminProduct: vi.fn(),
  useUpdateProduct: vi.fn(),
  useUploadProductImage: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminEditProductPage from "@/pages/AdminEditProductPage";
import {
  useAdminProduct,
  useUpdateProduct,
  useUploadProductImage,
} from "@/hooks/useAdminProduct";
import { toast } from "sonner";

const makeProduct = (overrides = {}) => ({
  _id: "p1",
  name: "Draft Shirt",
  description: "A draft shirt.",
  price: 1500,
  discountPrice: 1200,
  countInStock: 7,
  sku: "DRAFT-1",
  category: "Shirts",
  brand: "AtoZ",
  collections: "Summer",
  material: "Cotton",
  gender: "Unisex",
  sizes: ["S", "M"],
  colors: ["Blue"],
  images: [
    { url: "https://example.com/front.jpg", altText: "Front" },
    { url: "https://example.com/back.jpg" },
  ],
  isPublished: false,
  isFeatured: true,
  ...overrides,
});

const productState = (overrides = {}) => ({
  data: makeProduct(),
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

let updateProduct;
let uploadImage;

const renderPage = (productId = "p1") =>
  render(
    <MemoryRouter initialEntries={[`/admin/products/${productId}/edit`]}>
      <Routes>
        <Route
          path="/admin/products/:productId/edit"
          element={<AdminEditProductPage />}
        />
        <Route path="/admin/products" element={<p>Products list</p>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  updateProduct = vi
    .fn()
    .mockResolvedValue({ success: true, product: makeProduct() });
  useAdminProduct.mockReturnValue(productState());
  useUpdateProduct.mockReturnValue({
    mutateAsync: updateProduct,
    isPending: false,
  });

  uploadImage = vi.fn().mockResolvedValue({
    success: true,
    image: {
      url: "https://cdn.example.com/new-shirt.png",
      publicId: "atoz/products/new-shirt",
    },
  });
  useUploadProductImage.mockReturnValue({
    mutateAsync: uploadImage,
    isPending: false,
  });
});

describe("AdminEditProductPage", () => {
  it("shows a loader while the product is loading", () => {
    useAdminProduct.mockReturnValue(
      productState({ data: undefined, isPending: true })
    );

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading product…");
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminProduct.mockReturnValue(
      productState({
        data: undefined,
        isError: true,
        error: new Error("Could not load the product"),
        refetch,
      })
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load the product"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows a not-found state when the product is missing", () => {
    useAdminProduct.mockReturnValue(productState({ data: null }));

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent("Product not found");
  });

  it("pre-fills the form with the real product", () => {
    renderPage();

    expect(screen.getByLabelText("Product Name")).toHaveValue("Draft Shirt");
    expect(screen.getByLabelText("Description")).toHaveValue(
      "A draft shirt."
    );
    expect(screen.getByLabelText("Price")).toHaveValue(1500);
    expect(screen.getByLabelText("Discount Price")).toHaveValue(1200);
    expect(screen.getByLabelText("Stock")).toHaveValue(7);
    expect(screen.getByLabelText("SKU")).toHaveValue("DRAFT-1");
    expect(screen.getByLabelText("Category")).toHaveValue("Shirts");
    expect(screen.getByLabelText("Brand")).toHaveValue("AtoZ");
    expect(screen.getByLabelText("Collection")).toHaveValue("Summer");
    expect(screen.getByLabelText("Material")).toHaveValue("Cotton");
    expect(screen.getByLabelText("Gender")).toHaveValue("Unisex");
    expect(screen.getByLabelText("Sizes (comma-separated)")).toHaveValue(
      "S, M"
    );
    expect(screen.getByLabelText("Colors (comma-separated)")).toHaveValue(
      "Blue"
    );
    expect(
      screen.getByLabelText(/Image URLs/)
    ).toHaveValue(
      "https://example.com/front.jpg | Front\nhttps://example.com/back.jpg"
    );
    expect(screen.getByLabelText("Published")).not.toBeChecked();
    expect(screen.getByLabelText("Featured")).toBeChecked();
    expect(
      screen.getByRole("link", { name: "← Back to products" })
    ).toHaveAttribute("href", "/admin/products");
  });

  it("saves normalized arrays and numbers through the API", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Product Name"), {
      target: { value: "Updated Draft" },
    });
    fireEvent.change(screen.getByLabelText("Sizes (comma-separated)"), {
      target: { value: "S, M, L" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update Product" }));

    await waitFor(() =>
      expect(updateProduct).toHaveBeenCalledWith({
        productId: "p1",
        product: {
          name: "Updated Draft",
          description: "A draft shirt.",
          price: 1500,
          discountPrice: 1200,
          countInStock: 7,
          sku: "DRAFT-1",
          category: "Shirts",
          brand: "AtoZ",
          collections: "Summer",
          material: "Cotton",
          gender: "Unisex",
          sizes: ["S", "M", "L"],
          colors: ["Blue"],
          images: [
            { url: "https://example.com/front.jpg", altText: "Front" },
            { url: "https://example.com/back.jpg" },
          ],
          isPublished: false,
          isFeatured: true,
        },
      })
    );
    expect(toast.success).toHaveBeenCalledWith(
      "Product updated successfully"
    );
  });

  it("uploads a selected image and appends it to the image lines", async () => {
    renderPage();

    const file = new File(["image-bytes"], "new-shirt.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText("Upload images"), {
      target: { files: [file] },
    });

    await waitFor(() => expect(uploadImage).toHaveBeenCalledWith(file));

    await waitFor(() =>
      expect(screen.getByLabelText(/Image URLs/)).toHaveValue(
        "https://example.com/front.jpg | Front\nhttps://example.com/back.jpg\nhttps://cdn.example.com/new-shirt.png | new shirt"
      )
    );
    expect(screen.getByAltText("new shirt")).toBeInTheDocument();
  });

  it("rejects an unsupported file before uploading", async () => {
    renderPage();

    const file = new File(["notes"], "notes.txt", { type: "text/plain" });
    fireEvent.change(screen.getByLabelText("Upload images"), {
      target: { files: [file] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Only JPEG, PNG, or WebP images can be uploaded"
    );
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("reports upload failures inline", async () => {
    uploadImage.mockRejectedValue(new Error("Image uploads are not configured"));
    renderPage();

    const file = new File(["image-bytes"], "new-shirt.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText("Upload images"), {
      target: { files: [file] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Image uploads are not configured"
    );
  });

  it("removes an image from the image lines", async () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Remove image 1" }));

    await waitFor(() =>
      expect(screen.getByLabelText(/Image URLs/)).toHaveValue(
        "https://example.com/back.jpg"
      )
    );
  });

  it("shows field errors instead of saving invalid input", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Product Name"), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByLabelText("Price"), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByLabelText("Sizes (comma-separated)"), {
      target: { value: " , " },
    });
    fireEvent.change(screen.getByLabelText(/Image URLs/), {
      target: { value: "not-a-url" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update Product" }));

    expect(
      await screen.findByText("Product name is required")
    ).toBeInTheDocument();
    expect(screen.getByText("Price is required")).toBeInTheDocument();
    expect(
      screen.getByText("At least one size is required")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Each image line needs a valid URL")
    ).toBeInTheDocument();
    expect(updateProduct).not.toHaveBeenCalled();
  });

  it("reports API failures without losing the form", async () => {
    updateProduct.mockRejectedValue(new Error("A record with this sku already exists"));

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Update Product" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "A record with this sku already exists"
      )
    );
    expect(screen.getByLabelText("Product Name")).toHaveValue("Draft Shirt");
  });
});
