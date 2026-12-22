import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  api: { get: vi.fn() },
}));

import { api } from "@/lib/api";
import { getHealth } from "@/api/health";

beforeEach(() => {
  api.get.mockReset();
});

describe("getHealth", () => {
  it("calls the unauthenticated health endpoint", () => {
    getHealth();

    expect(api.get).toHaveBeenCalledWith("/health", { timeoutMs: 60000 });
  });
});
