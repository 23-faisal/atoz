import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/admin", () => ({
  getAdminUsers: vi.fn(),
  updateAdminUserRole: vi.fn(),
  deleteAdminUser: vi.fn(),
}));

import {
  deleteAdminUser,
  getAdminUsers,
  updateAdminUserRole,
} from "@/api/admin";
import {
  useAdminUsers,
  useDeleteUser,
  useUpdateUserRole,
} from "@/hooks/useAdminUsers";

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

describe("useAdminUsers", () => {
  it("requests a page and normalizes the response", async () => {
    getAdminUsers.mockResolvedValue({
      success: true,
      users: [{ _id: "u1", name: "Alice", role: "customer" }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });

    const { result } = renderHook(
      () => useAdminUsers({ page: 1, role: "customer", search: "ali" }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getAdminUsers).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      role: "customer",
      search: "ali",
    });
    expect(result.current.data).toEqual({
      users: [{ _id: "u1", name: "Alice", role: "customer" }],
      total: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });
  });

  it("falls back to empty data when the response is malformed", async () => {
    getAdminUsers.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useAdminUsers(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      users: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    });
  });
});

describe("useUpdateUserRole", () => {
  it("sends the role change", async () => {
    updateAdminUserRole.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useUpdateUserRole(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({ userId: "u1", role: "admin" });
    });

    expect(updateAdminUserRole).toHaveBeenCalledWith("u1", "admin");
  });
});

describe("useDeleteUser", () => {
  it("deletes the user", async () => {
    deleteAdminUser.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useDeleteUser(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync("u1");
    });

    expect(deleteAdminUser).toHaveBeenCalledWith("u1");
  });
});
