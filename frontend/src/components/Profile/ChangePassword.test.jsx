import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useChangePassword", () => ({
  useChangePassword: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import ChangePassword from "@/components/Profile/ChangePassword";
import { useChangePassword } from "@/hooks/useChangePassword";
import { toast } from "sonner";

let mutateAsync;

const fillForm = ({
  current = "secret123",
  next = "new-secret-123",
  confirm = "new-secret-123",
} = {}) => {
  fireEvent.change(screen.getByLabelText("Current password"), {
    target: { value: current },
  });
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: next },
  });
  fireEvent.change(screen.getByLabelText("Confirm new password"), {
    target: { value: confirm },
  });
};

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: /update password/i }));

beforeEach(() => {
  vi.clearAllMocks();
  mutateAsync = vi.fn().mockResolvedValue({ success: true });
  useChangePassword.mockReturnValue({ mutateAsync });
});

describe("ChangePassword", () => {
  it("submits the passwords and clears the form", async () => {
    render(<ChangePassword />);

    fillForm();
    submit();

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        currentPassword: "secret123",
        newPassword: "new-secret-123",
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Password updated");

    await waitFor(() =>
      expect(screen.getByLabelText("Current password")).toHaveValue("")
    );
    expect(screen.getByLabelText("New password")).toHaveValue("");
    expect(screen.getByLabelText("Confirm new password")).toHaveValue("");
  });

  it("shows the server message when the current password is wrong", async () => {
    mutateAsync.mockRejectedValue(new Error("Current password is incorrect"));

    render(<ChangePassword />);

    fillForm({ current: "wrong-password" });
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Current password is incorrect"
    );
    expect(screen.getByLabelText("New password")).toHaveValue("new-secret-123");
  });

  it("blocks mismatched, short, and unchanged passwords", async () => {
    render(<ChangePassword />);

    fillForm({ confirm: "different-123" });
    submit();

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "short" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "short" },
    });
    submit();

    expect(
      await screen.findByText("New password must be at least 6 characters")
    ).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();

    fillForm({ next: "secret123", confirm: "secret123" });
    submit();

    expect(
      await screen.findByText(
        "New password must be different from the current password"
      )
    ).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("requires the current password", async () => {
    render(<ChangePassword />);

    fillForm({ current: "" });
    submit();

    expect(
      await screen.findByText("Current password is required")
    ).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("has no serious or critical axe violations", async () => {
    const { container } = render(<ChangePassword />);

    await expectAccessible(container);
  });
});
