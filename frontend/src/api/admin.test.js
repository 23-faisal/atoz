import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ api: { post: vi.fn() } }));

import { api } from "@/lib/api";
import { uploadAdminImage } from "@/api/admin";

beforeEach(() => {
  api.post.mockReset();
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
