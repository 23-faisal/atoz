import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Loader from "@/components/Common/Loader";
import ErrorState from "@/components/Common/ErrorState";
import EmptyState from "@/components/Common/EmptyState";

describe("Loader", () => {
  it("announces progress with the given message", () => {
    render(<Loader message="Loading products…" />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading products…");
  });

  it("has a default message", () => {
    render(<Loader />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });
});

describe("ErrorState", () => {
  it("announces the error and retries", () => {
    const onRetry = vi.fn();

    render(<ErrorState message="Unable to load." onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("hides the retry button when no handler is given", () => {
    render(<ErrorState message="Not found." />);

    expect(screen.getByRole("alert")).toHaveTextContent("Not found.");
    expect(
      screen.queryByRole("button", { name: "Try again" })
    ).not.toBeInTheDocument();
  });

  it("supports a custom retry label", () => {
    render(<ErrorState onRetry={vi.fn()} retryLabel="Reload" />);

    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("renders the given message", () => {
    render(<EmptyState message="No products match these filters." />);

    expect(
      screen.getByText("No products match these filters.")
    ).toBeInTheDocument();
  });

  it("has a default message", () => {
    render(<EmptyState />);

    expect(screen.getByText("Nothing to show yet.")).toBeInTheDocument();
  });
});
