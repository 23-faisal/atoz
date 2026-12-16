import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/users", () => ({
  changePassword: vi.fn(),
}));

import { changePassword } from "@/api/users";
import { useChangePassword } from "@/hooks/useChangePassword";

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

describe("useChangePassword", () => {
  it("sends both passwords through the mutation", async () => {
    changePassword.mockResolvedValue({ success: true });

    const { result } = renderHook(() => useChangePassword(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        currentPassword: "secret123",
        newPassword: "new-secret-123",
      });
    });

    expect(changePassword).toHaveBeenCalledWith({
      currentPassword: "secret123",
      newPassword: "new-secret-123",
    });
  });
});
