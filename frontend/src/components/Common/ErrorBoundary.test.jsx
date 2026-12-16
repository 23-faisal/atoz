import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ErrorBoundary from "@/components/Common/ErrorBoundary";

let consoleError;

beforeEach(() => {
  // React reports caught render errors to console.error; keep the output quiet.
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("ErrorBoundary", () => {
  it("renders its children when nothing throws", () => {
    render(
      <ErrorBoundary>
        <p>Dashboard content</p>
      </ErrorBoundary>
    );

    expect(screen.getByText("Dashboard content")).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("shows an accessible fallback when a child throws", () => {
    const Boom = () => {
      throw new Error("boom");
    };

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong");
    expect(
      screen.getByRole("heading", { name: "Something went wrong" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload page" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(consoleError).toHaveBeenCalledWith(
      "Route render failed:",
      "boom",
      expect.anything()
    );
  });

  it("reports caught errors to an onError callback", () => {
    const Boom = () => {
      throw new Error("boom");
    };
    const onError = vi.fn();

    render(
      <ErrorBoundary onError={onError}>
        <Boom />
      </ErrorBoundary>
    );

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it("recovers when the user retries", async () => {
    let fail = true;
    const Flaky = () => {
      if (fail) {
        throw new Error("boom");
      }
      return <p>Recovered content</p>;
    };

    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Recovered content")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears the error when the route changes", async () => {
    let fail = true;
    const Flaky = () => {
      if (fail) {
        throw new Error("boom");
      }
      return <p>Next page</p>;
    };

    const { rerender } = render(
      <ErrorBoundary resetKey="/broken">
        <Flaky />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();

    fail = false;
    rerender(
      <ErrorBoundary resetKey="/healthy">
        <Flaky />
      </ErrorBoundary>
    );

    expect(await screen.findByText("Next page")).toBeInTheDocument();
  });

  it("reloads the page from the recovery action", () => {
    const Boom = () => {
      throw new Error("boom");
    };
    const onReload = vi.fn();

    render(
      <ErrorBoundary onReload={onReload}>
        <Boom />
      </ErrorBoundary>
    );

    fireEvent.click(screen.getByRole("button", { name: "Reload page" }));

    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
