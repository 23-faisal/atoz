import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAdminAuditLogs", () => ({
  useAdminAuditLogs: vi.fn(),
}));
vi.mock("@/hooks/useAdminUsers", () => ({
  useAdminUsers: vi.fn(),
}));

import AdminAuditLogPage from "@/pages/AdminAuditLogPage";
import { useAdminAuditLogs } from "@/hooks/useAdminAuditLogs";
import { useAdminUsers } from "@/hooks/useAdminUsers";

const makeLog = (overrides = {}) => ({
  _id: "log-1",
  requestId: "req-1",
  admin: { name: "Audit Admin", email: "admin@example.com" },
  method: "PATCH",
  path: "/api/orders/order-1/status",
  status: 200,
  createdAt: "2026-01-15T10:00:00.000Z",
  ...overrides,
});

const auditState = (overrides = {}) => ({
  data: {
    auditLogs: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
  },
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  useAdminAuditLogs.mockReturnValue(auditState());
  useAdminUsers.mockReturnValue({
    data: {
      users: [
        {
          _id: "admin-1",
          name: "Audit Admin",
          email: "admin@example.com",
          role: "admin",
        },
      ],
      total: 1,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    },
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  });
});

describe("AdminAuditLogPage", () => {
  it("shows a loader while audit logs are loading", () => {
    useAdminAuditLogs.mockReturnValue(auditState({ isPending: true }));

    render(<AdminAuditLogPage />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading audit logs…"
    );
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminAuditLogs.mockReturnValue(
      auditState({
        isError: true,
        error: new Error("Could not load audit logs"),
        refetch,
      })
    );

    render(<AdminAuditLogPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load audit logs"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when there are no entries", () => {
    render(<AdminAuditLogPage />);

    expect(screen.getByText("No audit entries found.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("lists audit entries with time, admin, method, path, and status", async () => {
    useAdminAuditLogs.mockReturnValue(
      auditState({
        data: {
          auditLogs: [
            makeLog(),
            makeLog({
              _id: "log-2",
              admin: null,
              method: "DELETE",
              path: "/api/admin/users/u1",
              status: 403,
              createdAt: "2026-01-16T10:00:00.000Z",
            }),
          ],
          total: 2,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      })
    );

    render(<AdminAuditLogPage />);

    expect(screen.getByRole("heading", { name: "Audit Log" })).toBeInTheDocument();
    expect(screen.getByText("2 entries")).toBeInTheDocument();
    expect(screen.getByText("Audit Admin")).toBeInTheDocument();
    expect(screen.getByText("admin@example.com")).toBeInTheDocument();
    expect(screen.getByText("Unknown admin")).toBeInTheDocument();
    expect(screen.getByText("PATCH")).toBeInTheDocument();
    expect(screen.getByText("/api/orders/order-1/status")).toBeInTheDocument();
    expect(screen.getByText("DELETE")).toBeInTheDocument();
    expect(screen.getByText("200")).toBeInTheDocument();
    expect(
      screen.getByText(new Date("2026-01-15T10:00:00.000Z").toLocaleString())
    ).toBeInTheDocument();

    await expectAccessible();
  });

  it("paginates through audit entries", async () => {
    useAdminAuditLogs.mockImplementation(({ page = 1 } = {}) =>
      auditState({
        data: {
          auditLogs: [makeLog({ _id: `log-${page}`, requestId: `req-${page}` })],
          total: 25,
          page,
          pageSize: 20,
          totalPages: 2,
        },
      })
    );

    render(<AdminAuditLogPage />);

    expect(useAdminAuditLogs).toHaveBeenCalledWith({ page: 1 });
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() =>
      expect(useAdminAuditLogs).toHaveBeenCalledWith({ page: 2 })
    );
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous" }));

    await waitFor(() =>
      expect(screen.getByText("Page 1 of 2")).toBeInTheDocument()
    );
    expect(useAdminAuditLogs).toHaveBeenLastCalledWith({ page: 1 });
  });

  it("applies admin and date filters and resets to the first page", async () => {
    useAdminAuditLogs.mockImplementation(({ page = 1 } = {}) =>
      auditState({
        data: {
          auditLogs: [makeLog({ _id: `log-${page}` })],
          total: 25,
          page,
          pageSize: 20,
          totalPages: 2,
        },
      })
    );

    render(<AdminAuditLogPage />);

    expect(
      screen.getByRole("combobox", { name: "Admin" })
    ).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(useAdminAuditLogs).toHaveBeenCalledWith({ page: 2 })
    );

    fireEvent.change(screen.getByLabelText("Admin"), {
      target: { value: "admin-1" },
    });
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-01-31" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() =>
      expect(useAdminAuditLogs).toHaveBeenLastCalledWith({
        page: 1,
        admin: "admin-1",
        from: "2026-01-01T00:00:00.000Z",
        to: "2026-01-31T23:59:59.999Z",
      })
    );
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
  });

  it("blocks an invalid date range without requesting filtered entries", () => {
    render(<AdminAuditLogPage />);

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-02-10" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-02-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Start date must be on or before end date."
    );
    expect(useAdminAuditLogs).toHaveBeenLastCalledWith({ page: 1 });
    expect(
      useAdminAuditLogs.mock.calls.some(
        ([args]) => args.admin || args.from || args.to
      )
    ).toBe(false);
  });

  it("clears filters and returns to the first page", async () => {
    useAdminAuditLogs.mockImplementation((args = {}) =>
      auditState({
        data: {
          auditLogs: [makeLog()],
          total: 25,
          page: args.page ?? 1,
          pageSize: 20,
          totalPages: 2,
        },
      })
    );

    render(<AdminAuditLogPage />);

    fireEvent.change(screen.getByLabelText("Admin"), {
      target: { value: "admin-1" },
    });
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-01-31" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() =>
      expect(useAdminAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ admin: "admin-1" })
      )
    );

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(useAdminAuditLogs).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, admin: "admin-1" })
      )
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    await waitFor(() =>
      expect(useAdminAuditLogs).toHaveBeenLastCalledWith({ page: 1 })
    );
    expect(screen.getByLabelText("Admin")).toHaveValue("");
    expect(screen.getByLabelText("From")).toHaveValue("");
    expect(screen.getByLabelText("To")).toHaveValue("");
    expect(
      screen.queryByText("Start date must be on or before end date.")
    ).not.toBeInTheDocument();
  });

  it("has no serious or critical axe violations with entries rendered", async () => {
    useAdminAuditLogs.mockReturnValue(
      auditState({
        data: {
          auditLogs: [makeLog()],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      })
    );

    render(<AdminAuditLogPage />);

    await expectAccessible();
  });
});
