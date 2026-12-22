import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAdminProducts", () => ({
  useAdminProducts: vi.fn(),
  useDeleteProduct: vi.fn(),
  useUpdateProductStatus: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminProductsManagement from "@/pages/AdminProductsManagement";
import {
  useAdminProducts,
  useDeleteProduct,
  useUpdateProductStatus,
} from "@/hooks/useAdminProducts";
import { toast } from "sonner";

const makeProduct = (overrides = {}) => ({
  _id: "product-1",
  name: "Admin Shirt",
  price: 1500,
  sku: "SKU-1",
  countInStock: 4,
  isPublished: true,
  images: [{ url: "https://example.com/shirt.jpg" }],
  ...overrides,
});

const productsState = (overrides = {}) => ({
  data: {
    products: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
  },
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

let removeProduct;
let updateProductStatus;

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminProductsManagement />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  removeProduct = vi.fn().mockResolvedValue({ success: true });
  updateProductStatus = vi.fn().mockResolvedValue({ success: true });
  useAdminProducts.mockReturnValue(productsState());
  useDeleteProduct.mockReturnValue({ mutateAsync: removeProduct });
  useUpdateProductStatus.mockReturnValue({
    mutateAsync: updateProductStatus,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AdminProductsManagement", () => {
  it("shows a loader while products are loading", () => {
    useAdminProducts.mockReturnValue(productsState({ isPending: true }));

    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading products…");
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminProducts.mockReturnValue(
      productsState({
        isError: true,
        error: new Error("Could not load products"),
        refetch,
      })
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load products"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when there are no products", () => {
    renderPage();

    expect(screen.getByText("No products found.")).toBeInTheDocument();
  });

  it("lists products with price, stock, and publish state", () => {
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [
            makeProduct({ isLowStock: true }),
            makeProduct({
              _id: "product-2",
              name: "Draft Jacket",
              sku: "SKU-2",
              price: 5000,
              countInStock: 0,
              isPublished: false,
              images: [],
            }),
          ],
          total: 12,
          page: 1,
          pageSize: 10,
          totalPages: 2,
        },
      })
    );

    renderPage();

    expect(screen.getByText("Admin Shirt")).toBeInTheDocument();
    expect(screen.getByText("Draft Jacket")).toBeInTheDocument();
    expect(screen.getByText("$ 1,500")).toBeInTheDocument();
    expect(screen.getByText("$ 5,000")).toBeInTheDocument();
    expect(screen.getByText("SKU-1")).toBeInTheDocument();
    expect(screen.getByText("SKU-2")).toBeInTheDocument();
    const table = within(
      screen.getByRole("table", {
        name: "Products with price, SKU, stock, publish state, and actions",
      })
    );
    const headers = table.getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Product",
      "Price",
      "SKU",
      "Stock",
      "Status",
      "Actions",
    ]);
    headers.forEach((header) => {
      expect(header).toHaveAttribute("scope", "col");
    });
    expect(table.getByText("Published")).toBeInTheDocument();
    expect(table.getByText("Low")).toBeInTheDocument();
    expect(table.getByText("Draft")).toBeInTheDocument();
    expect(
      table.getByRole("switch", { name: "Unpublish Admin Shirt" })
    ).toHaveAttribute("aria-checked", "true");
    expect(
      table.getByRole("switch", { name: "Publish Draft Jacket" })
    ).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("12 products")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Edit" })[0]).toHaveAttribute(
      "href",
      "/admin/products/product-1/edit"
    );
    expect(
      screen.getByRole("link", { name: "Add Product" })
    ).toHaveAttribute("href", "/admin/products/new");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });

  it("publishes a draft from the status toggle", async () => {
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [
            makeProduct({
              _id: "product-2",
              name: "Draft Jacket",
              sku: "SKU-2",
              isPublished: false,
            }),
          ],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(
      screen.getByRole("switch", { name: "Publish Draft Jacket" })
    );

    await waitFor(() =>
      expect(updateProductStatus).toHaveBeenCalledWith({
        productId: "product-2",
        isPublished: true,
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Product published");
  });

  it("moves a published product back to draft from the status toggle", async () => {
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [makeProduct()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(
      screen.getByRole("switch", { name: "Unpublish Admin Shirt" })
    );

    await waitFor(() =>
      expect(updateProductStatus).toHaveBeenCalledWith({
        productId: "product-1",
        isPublished: false,
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Product moved to draft");
  });

  it("shows the API error when the status update fails", async () => {
    updateProductStatus.mockRejectedValue(new Error("Product not found"));
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [
            makeProduct({
              _id: "product-2",
              name: "Draft Jacket",
              isPublished: false,
            }),
          ],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(
      screen.getByRole("switch", { name: "Publish Draft Jacket" })
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Product not found")
    );
  });

  it("deletes a confirmed product", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [makeProduct()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Admin Shirt" })
    );

    await waitFor(() =>
      expect(removeProduct).toHaveBeenCalledWith("product-1")
    );
    expect(toast.success).toHaveBeenCalledWith("Product deleted successfully");
  });

  it("does not delete when the confirmation is dismissed", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [makeProduct()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Admin Shirt" })
    );

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(removeProduct).not.toHaveBeenCalled();
  });

  it("shows the API error when deletion fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    removeProduct.mockRejectedValue(new Error("Product not found"));
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [makeProduct()],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      })
    );

    renderPage();

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Admin Shirt" })
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Product not found")
    );
  });

  it("searches and returns to the first page", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Search"), {
      target: { value: "  shirt  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(useAdminProducts).toHaveBeenLastCalledWith({
        page: 1,
        search: "shirt",
        isPublished: "",
      })
    );
  });

  it("filters drafts and returns to the first page", async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "false" },
    });

    await waitFor(() =>
      expect(useAdminProducts).toHaveBeenLastCalledWith({
        page: 1,
        search: "",
        isPublished: "false",
      })
    );
  });

  it("moves to the next page", async () => {
    useAdminProducts.mockReturnValue(
      productsState({
        data: {
          products: [makeProduct()],
          total: 12,
          page: 1,
          pageSize: 10,
          totalPages: 2,
        },
      })
    );

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() =>
      expect(useAdminProducts).toHaveBeenLastCalledWith({
        page: 2,
        search: "",
        isPublished: "",
      })
    );
  });
  it("has no serious or critical axe violations", async () => {
    renderPage();

    await expectAccessible();
  });
});
