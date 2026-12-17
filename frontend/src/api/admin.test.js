import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ api: { get: vi.fn(), post: vi.fn() } }));

import { api } from "@/lib/api";
import { getAdminAuditLogs, uploadAdminImage } from "@/api/admin";

beforeEach(() => {
  api.get.mockReset();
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
