import { Component } from "react";

import { Button } from "@/components/ui/button";

/**
 * Catches render errors and failed lazy chunks inside a layout's routed content
 * so the header/sidebar stay usable and the user gets a recovery path instead
 * of a blank page.
 *
 * `resetKey` (usually the current pathname) clears the error when the user
 * navigates elsewhere; "Reload page" recovers from a failed chunk download.
 */
class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Console only: no props, state, or user data are logged.
    console.error("Route render failed:", error?.message, info?.componentStack);

    if (this.props.onError) {
      this.props.onError(error, info);
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  handleReload = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }

    window.location.reload();
  };

  render() {
    const { error } = this.state;

    if (!error) {
      return this.props.children;
    }

    return (
      <section
        role="alert"
        aria-labelledby="route-error-title"
        className="text-center my-16 px-4"
      >
        <h1
          id="route-error-title"
          className="text-2xl font-semibold text-slate-800 mb-3"
        >
          Something went wrong
        </h1>
        <p className="mb-6 text-slate-600">
          This page could not be displayed. Please try again.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={this.handleReload}>
            Reload page
          </Button>
          <Button type="button" variant="outline" onClick={this.handleRetry}>
            Try again
          </Button>
        </div>
      </section>
    );
  }
}

export default ErrorBoundary;
