import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { api } from "@/lib/api";
import { changePassword } from "@/api/users";

beforeEach(() => {
  Object.values(api).forEach((method) => method.mockReset());
});

describe("user API", () => {
  it("posts both passwords to the change-password endpoint", () => {
    changePassword({
      currentPassword: "secret123",
      newPassword: "new-secret-123",
    });

    expect(api.post).toHaveBeenCalledWith("/users/password", {
      currentPassword: "secret123",
      newPassword: "new-secret-123",
    });
  });
});
