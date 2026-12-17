import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  getAdminAuditLogs: vi.fn(),
}));

import { getAdminAuditLogs } from "@/api/admin";
import { useAdminAuditLogs } from "@/hooks/useAdminAuditLogs";

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useAdminAuditLogs", () => {
  it("requests a page and normalizes the response", async () => {
    getAdminAuditLogs.mockResolvedValue({
      success: true,
      auditLogs: [{ _id: "a1", method: "POST", path: "/api/admin/users" }],
      total: 25,
      page: 2,
      pageSize: 20,
      totalPages: 2,
    });

    const { result } = renderHook(
      () => useAdminAuditLogs({ page: 2, pageSize: 20 }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminAuditLogs).toHaveBeenCalledWith({ page: 2, pageSize: 20 });
    expect(result.current.data).toEqual({
      auditLogs: [{ _id: "a1", method: "POST", path: "/api/admin/users" }],
      total: 25,
      page: 2,
      pageSize: 20,
      totalPages: 2,
    });
  });

  it("forwards admin and date filters to the API", async () => {
    getAdminAuditLogs.mockResolvedValue({
      success: true,
      auditLogs: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });

    const { result } = renderHook(
      () =>
        useAdminAuditLogs({
          page: 1,
          admin: "admin-1",
          from: "2026-01-01T00:00:00.000Z",
          to: "2026-01-31T23:59:59.999Z",
        }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminAuditLogs).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      admin: "admin-1",
      from: "2026-01-01T00:00:00.000Z",
      to: "2026-01-31T23:59:59.999Z",
    });
  });

  it("falls back to empty data when the response is malformed", async () => {
    getAdminAuditLogs.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useAdminAuditLogs(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminAuditLogs).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
    expect(result.current.data).toEqual({
      auditLogs: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });
  });
});
