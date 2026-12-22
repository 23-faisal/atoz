import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  api: { delete: vi.fn(), get: vi.fn(), patch: vi.fn(), post: vi.fn() },
}));

import { api } from "@/lib/api";
import {
  createAdminCoupon,
  createAdminProduct,
  deleteAdminCoupon,
  getAdminAuditLogs,
  getAdminCoupon,
  getAdminCoupons,
  updateAdminCoupon,
  updateAdminProductStatus,
  uploadAdminImage,
} from "@/api/admin";

beforeEach(() => {
  api.delete.mockReset();
  api.get.mockReset();
  api.patch.mockReset();
  api.post.mockReset();
});

describe("getAdminAuditLogs", () => {
  it("requests the admin audit log list with pagination", () => {
    getAdminAuditLogs({ page: 2, pageSize: 20 });

    expect(api.get).toHaveBeenCalledWith("/admin/audit-logs", {
      query: { page: 2, pageSize: 20 },
    });
  });
});

describe("getAdminCoupons", () => {
  it("requests the admin coupon list with filters", () => {
    getAdminCoupons({ page: 2, pageSize: 10, search: "SAVE", isActive: "true" });

    expect(api.get).toHaveBeenCalledWith("/admin/coupons", {
      query: { page: 2, pageSize: 10, search: "SAVE", isActive: "true" },
    });
  });
});

describe("getAdminCoupon", () => {
  it("requests one coupon by id", () => {
    getAdminCoupon("c1");

    expect(api.get).toHaveBeenCalledWith("/admin/coupons/c1");
  });
});

describe("admin coupon mutations", () => {
  it("creates a coupon", () => {
    const coupon = { code: "SAVE10", discountType: "percentage", value: 10 };

    createAdminCoupon(coupon);

    expect(api.post).toHaveBeenCalledWith("/admin/coupons", coupon);
  });

  it("updates a coupon", () => {
    const coupon = { code: "SAVE20", isActive: false };

    updateAdminCoupon("c1", coupon);

    expect(api.patch).toHaveBeenCalledWith("/admin/coupons/c1", coupon);
  });

  it("deletes a coupon", () => {
    deleteAdminCoupon("c1");

    expect(api.delete).toHaveBeenCalledWith("/admin/coupons/c1");
  });
});

describe("admin product mutations", () => {
  it("creates a product", () => {
    const product = { name: "New Shirt", price: 1200, sku: "NEW-1" };

    createAdminProduct(product);

    expect(api.post).toHaveBeenCalledWith(
      "/products/create-product",
      product
    );
  });

  it("updates a product's publish state", () => {
    updateAdminProductStatus("p1", false);

    expect(api.patch).toHaveBeenCalledWith("/admin/products/p1/status", {
      isPublished: false,
    });
  });
});

describe("admin image API", () => {
  it("posts the file as multipart form data", () => {
    const file = new File(["image-bytes"], "shirt.png", {
      type: "image/png",
    });

    uploadAdminImage(file);

    expect(api.post).toHaveBeenCalledTimes(1);

    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe("/admin/uploads/image");
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("image")).toBe(file);
  });
});
