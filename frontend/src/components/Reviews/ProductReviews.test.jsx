import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useReviews", () => ({
  useProductReviews: vi.fn(),
  useSaveReview: vi.fn(),
  useDeleteReview: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import ProductReviews from "@/components/Reviews/ProductReviews";
import {
  useDeleteReview,
  useProductReviews,
  useSaveReview,
} from "@/hooks/useReviews";
import useAuthStore from "@/store/authStore";
import { toast } from "sonner";

const authInitialState = useAuthStore.getState();

const makeReview = (overrides = {}) => ({
  _id: "r1",
  rating: 4,
  comment: "Great fabric.",
  createdAt: "2026-01-15T10:00:00.000Z",
  user: { _id: "u2", name: "Review Writer" },
  ...overrides,
});

const reviewsState = (overrides = {}) => ({
  data: [],
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
  ...overrides,
});

let saveReview;
let deleteReview;

const renderReviews = (props = {}) =>
  render(
    <MemoryRouter>
      <ProductReviews productId="p1" rating={4.5} numReviews={2} {...props} />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();

  useAuthStore.setState(
    {
      ...authInitialState,
      user: {
        _id: "u1",
        name: "Signed In",
        email: "signed@example.com",
        role: "customer",
      },
      initialized: true,
      loading: false,
    },
    true
  );

  saveReview = vi.fn().mockResolvedValue({ success: true });
  deleteReview = vi.fn().mockResolvedValue({ success: true });

  useProductReviews.mockReturnValue(reviewsState());
  useSaveReview.mockReturnValue({ mutateAsync: saveReview, isPending: false });
  useDeleteReview.mockReturnValue({
    mutateAsync: deleteReview,
    isPending: false,
  });
});

describe("ProductReviews", () => {
  it("shows a loader while reviews are loading", () => {
    useProductReviews.mockReturnValue(
      reviewsState({ data: undefined, isPending: true })
    );

    renderReviews();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading reviews…"
    );
  });

  it("shows an error with a retry action", () => {
    const refetch = vi.fn();
    useProductReviews.mockReturnValue(
      reviewsState({
        isError: true,
        error: new Error("Could not load reviews"),
        refetch,
      })
    );

    renderReviews();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load reviews"
    );

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("shows the rating summary and an empty state", () => {
    renderReviews({ rating: 0, numReviews: 0 });

    expect(screen.getByText("No ratings yet")).toBeInTheDocument();
    expect(
      screen.getByText(
        "No reviews yet. Be the first to review this product."
      )
    ).toBeInTheDocument();
  });

  it("lists reviews with the reviewer, stars, and date", () => {
    useProductReviews.mockReturnValue(
      reviewsState({
        data: [
          makeReview(),
          makeReview({
            _id: "r2",
            rating: 5,
            comment: "",
            user: { _id: "u3", name: "Second Writer" },
          }),
        ],
      })
    );

    renderReviews();

    expect(screen.getByText("Review Writer")).toBeInTheDocument();
    expect(screen.getByText("Second Writer")).toBeInTheDocument();
    expect(screen.getByText("Great fabric.")).toBeInTheDocument();
    expect(screen.getAllByLabelText("4 out of 5 stars").length).toBeGreaterThan(
      0
    );
    expect(screen.getAllByLabelText("5 out of 5 stars")).toHaveLength(2);
    expect(
      screen.getAllByText(
        new Date("2026-01-15T10:00:00.000Z").toLocaleDateString()
      )
    ).toHaveLength(2);
  });

  it("prompts guests to log in instead of showing the form", () => {
    useAuthStore.setState({ user: null, initialized: true, loading: false });

    renderReviews();

    expect(
      screen.getByRole("link", { name: "Log in" })
    ).toHaveAttribute("href", "/login");
    expect(
      screen.queryByRole("button", { name: "Submit review" })
    ).not.toBeInTheDocument();
  });

  it("requires a rating before submitting", () => {
    renderReviews();

    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please choose a rating."
    );
    expect(saveReview).not.toHaveBeenCalled();
  });

  it("submits a rating and trimmed comment", async () => {
    renderReviews();

    fireEvent.click(screen.getByRole("radio", { name: "5 stars" }));
    fireEvent.change(screen.getByLabelText("Comment (optional)"), {
      target: { value: "  Excellent quality.  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() =>
      expect(saveReview).toHaveBeenCalledWith({
        rating: 5,
        comment: "Excellent quality.",
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Review posted.");
  });

  it("omits an empty comment", async () => {
    renderReviews();

    fireEvent.click(screen.getByRole("radio", { name: "3 stars" }));
    fireEvent.change(screen.getByLabelText("Comment (optional)"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() =>
      expect(saveReview).toHaveBeenCalledWith({
        rating: 3,
        comment: undefined,
      })
    );
  });

  it("surfaces a save error without losing the form", async () => {
    saveReview.mockRejectedValue(new Error("Could not save your review"));
    renderReviews();

    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save your review"
    );
    expect(screen.getByRole("radio", { name: "4 stars" })).toBeChecked();
  });

  it("prefills and updates the signed-in user's review", async () => {
    useProductReviews.mockReturnValue(
      reviewsState({
        data: [makeReview({ user: { _id: "u1", name: "Signed In" } })],
      })
    );

    renderReviews();

    expect(screen.getByText("Your review")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "4 stars" })).toBeChecked();
    expect(screen.getByLabelText("Comment (optional)")).toHaveValue(
      "Great fabric."
    );

    fireEvent.click(screen.getByRole("radio", { name: "5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Update review" }));

    await waitFor(() =>
      expect(saveReview).toHaveBeenCalledWith({
        rating: 5,
        comment: "Great fabric.",
      })
    );
    expect(toast.success).toHaveBeenCalledWith("Review updated.");
  });

  it("deletes the signed-in user's review", async () => {
    useProductReviews.mockReturnValue(
      reviewsState({
        data: [makeReview({ user: { _id: "u1", name: "Signed In" } })],
      })
    );

    renderReviews();

    fireEvent.click(screen.getByRole("button", { name: "Delete my review" }));

    await waitFor(() => expect(deleteReview).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Review deleted.");
  });
});
