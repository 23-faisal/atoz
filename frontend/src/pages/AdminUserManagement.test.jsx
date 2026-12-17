import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useAdminUsers", () => ({
  useAdminUsers: vi.fn(),
  useUpdateUserRole: vi.fn(),
  useDeleteUser: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import AdminUserManagement from "@/pages/AdminUserManagement";
import {
  useAdminUsers,
  useDeleteUser,
  useUpdateUserRole,
} from "@/hooks/useAdminUsers";
import { toast } from "sonner";

const makeUser = (overrides = {}) => ({
  _id: "user-1",
  name: "Alice Customer",
  email: "alice@example.com",
  role: "customer",
  ...overrides,
});

const usersState = (overrides = {}) => ({
  data: {
    users: [],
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

let changeRole;
let removeUser;

beforeEach(() => {
  vi.clearAllMocks();
  changeRole = vi.fn().mockResolvedValue({ success: true });
  removeUser = vi.fn().mockResolvedValue({ success: true });
  useAdminUsers.mockReturnValue(usersState());
  useUpdateUserRole.mockReturnValue({ mutateAsync: changeRole });
  useDeleteUser.mockReturnValue({ mutateAsync: removeUser });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AdminUserManagement", () => {
  it("shows a loader while users are loading", () => {
    useAdminUsers.mockReturnValue(usersState({ isPending: true }));

    render(<AdminUserManagement />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading users…");
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useAdminUsers.mockReturnValue(
      usersState({
        isError: true,
        error: new Error("Could not load users"),
        refetch,
      })
    );

    render(<AdminUserManagement />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load users"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows an empty state when no users match", () => {
    render(<AdminUserManagement />);

    expect(screen.getByText("No users found.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("lists users with their role and pagination", () => {
    useAdminUsers.mockReturnValue(
      usersState({
        data: {
          users: [
            makeUser(),
            makeUser({
              _id: "user-2",
              name: "Bob Admin",
              email: "bob@example.com",
              role: "admin",
            }),
          ],
          total: 12,
          page: 1,
          pageSize: 10,
          totalPages: 2,
        },
      })
    );

    render(<AdminUserManagement />);

    expect(screen.getByText("Alice Customer")).toBeInTheDocument();
    expect(screen.getByText("Bob Admin")).toBeInTheDocument();
    expect(screen.getByText("12 users")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Role for Alice Customer")).toHaveValue(
      "customer"
    );
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();

    const table = screen.getByRole("table", {
      name: "Users with email, role, and actions",
    });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Name",
      "Email",
      "Role",
      "Actions",
    ]);
    headers.forEach((header) => {
      expect(header).toHaveAttribute("scope", "col");
    });
  });

  it("persists a role change and confirms it", async () => {
    useAdminUsers.mockReturnValue(
      usersState({ data: { users: [makeUser()], total: 1, page: 1, pageSize: 10, totalPages: 1 } })
    );

    render(<AdminUserManagement />);

    fireEvent.change(screen.getByLabelText("Role for Alice Customer"), {
      target: { value: "admin" },
    });

    await waitFor(() =>
      expect(changeRole).toHaveBeenCalledWith({
        userId: "user-1",
        role: "admin",
      })
    );
    expect(toast.success).toHaveBeenCalledWith(
      "Alice Customer is now admin"
    );
  });

  it("shows the backend error when a role change is rejected", async () => {
    changeRole.mockRejectedValue(new Error("Cannot remove the last admin"));
    useAdminUsers.mockReturnValue(
      usersState({ data: { users: [makeUser({ role: "admin" })], total: 1, page: 1, pageSize: 10, totalPages: 1 } })
    );

    render(<AdminUserManagement />);

    fireEvent.change(screen.getByLabelText("Role for Alice Customer"), {
      target: { value: "customer" },
    });

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Cannot remove the last admin")
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("deletes a confirmed user", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    useAdminUsers.mockReturnValue(
      usersState({ data: { users: [makeUser()], total: 1, page: 2, pageSize: 10, totalPages: 2 } })
    );

    render(<AdminUserManagement />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Alice Customer" }));

    await waitFor(() => expect(removeUser).toHaveBeenCalledWith("user-1"));
    expect(toast.success).toHaveBeenCalledWith("User deleted successfully");
  });

  it("does not delete when the confirmation is dismissed", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    useAdminUsers.mockReturnValue(
      usersState({ data: { users: [makeUser()], total: 1, page: 1, pageSize: 10, totalPages: 1 } })
    );

    render(<AdminUserManagement />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Alice Customer" }));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(removeUser).not.toHaveBeenCalled();
  });

  it("shows the backend error when deletion fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    removeUser.mockRejectedValue(new Error("You cannot delete your own account"));
    useAdminUsers.mockReturnValue(
      usersState({ data: { users: [makeUser()], total: 1, page: 1, pageSize: 10, totalPages: 1 } })
    );

    render(<AdminUserManagement />);

    fireEvent.click(screen.getByRole("button", { name: "Delete Alice Customer" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "You cannot delete your own account"
      )
    );
  });

  it("searches and returns to the first page", async () => {
    render(<AdminUserManagement />);

    fireEvent.change(screen.getByLabelText("Search"), {
      target: { value: "  alice  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() =>
      expect(useAdminUsers).toHaveBeenLastCalledWith({
        page: 1,
        role: "",
        search: "alice",
      })
    );
  });

  it("filters by role and returns to the first page", async () => {
    render(<AdminUserManagement />);

    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "admin" },
    });

    await waitFor(() =>
      expect(useAdminUsers).toHaveBeenLastCalledWith({
        page: 1,
        role: "admin",
        search: "",
      })
    );
  });

  it("moves to the next page", async () => {
    useAdminUsers.mockReturnValue(
      usersState({
        data: {
          users: [makeUser()],
          total: 12,
          page: 1,
          pageSize: 10,
          totalPages: 2,
        },
      })
    );

    render(<AdminUserManagement />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() =>
      expect(useAdminUsers).toHaveBeenLastCalledWith({
        page: 2,
        role: "",
        search: "",
      })
    );
  });
  it("has no serious or critical axe violations", async () => {
    render(<AdminUserManagement />);

    await expectAccessible();
  });
});
