import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/Common/EmptyState";
import ErrorState from "@/components/Common/ErrorState";
import Loader from "@/components/Common/Loader";
import {
  useDeleteReview,
  useProductReviews,
  useSaveReview,
} from "@/hooks/useReviews";
import useAuthStore from "@/store/authStore";

const MAX_COMMENT_LENGTH = 1000;

const StarRating = ({ value }) => {
  const filled = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));

  return (
    <span
      className="text-amber-500"
      aria-label={`${filled} out of 5 stars`}
    >
      <span aria-hidden="true">
        {"★".repeat(filled)}
        {"☆".repeat(5 - filled)}
      </span>
    </span>
  );
};

const formatDate = (value) => {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();
};

const ProductReviews = ({ productId, rating = 0, numReviews = 0 }) => {
  const user = useAuthStore((state) => state.user);
  const {
    data: reviews = [],
    isPending,
    isError,
    error,
    refetch,
  } = useProductReviews(productId);
  const { mutateAsync: saveReview, isPending: isSaving } =
    useSaveReview(productId);
  const { mutateAsync: deleteReview, isPending: isDeleting } =
    useDeleteReview(productId);

  const [selectedRating, setSelectedRating] = useState(0);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState("");

  const ownReview = user
    ? reviews.find((review) => {
        const reviewUserId = review.user?._id ?? review.user;

        return reviewUserId === user._id;
      })
    : null;

  // Keep the form in sync with the signed-in user's saved review.
  useEffect(() => {
    setSelectedRating(ownReview?.rating ?? 0);
    setComment(ownReview?.comment ?? "");
  }, [ownReview]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!selectedRating) {
      setFormError("Please choose a rating.");
      return;
    }

    try {
      await saveReview({
        rating: selectedRating,
        comment: comment.trim() || undefined,
      });
      toast.success(ownReview ? "Review updated." : "Review posted.");
    } catch (saveError) {
      setFormError(saveError?.message || "Could not save your review");
    }
  };

  const handleDelete = async () => {
    setFormError("");

    try {
      await deleteReview();
      setSelectedRating(0);
      setComment("");
      toast.success("Review deleted.");
    } catch (deleteError) {
      setFormError(deleteError?.message || "Could not delete your review");
    }
  };

  const total = Number(numReviews) || reviews.length;
  const average = Number(rating) || 0;

  return (
    <section
      aria-labelledby="product-reviews-heading"
      className="mt-20 border-t pt-10"
    >
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="product-reviews-heading" className="text-2xl font-medium">
          Customer reviews
        </h2>

        {total > 0 ? (
          <p className="text-slate-600">
            <StarRating value={average} />{" "}
            <span className="font-medium">{average.toFixed(1)}</span> out of 5
            ({total} {total === 1 ? "review" : "reviews"})
          </p>
        ) : (
          <p className="text-slate-600">No ratings yet</p>
        )}
      </div>

      {isPending && <Loader message="Loading reviews…" />}

      {isError && (
        <ErrorState
          message={error?.message || "Could not load reviews"}
          onRetry={refetch}
        />
      )}

      {!isPending && !isError && reviews.length === 0 && (
        <EmptyState message="No reviews yet. Be the first to review this product." />
      )}

      {!isPending && !isError && reviews.length > 0 && (
        <ul className="mb-10 space-y-4">
          {reviews.map((review) => {
            const reviewUserId = review.user?._id ?? review.user;
            const isOwn = Boolean(user && reviewUserId === user._id);

            return (
              <li
                key={review._id}
                className="rounded-lg bg-white p-4 shadow-sm"
              >
                <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-medium">
                    {review.user?.name ?? "AtoZ customer"}
                  </p>
                  <StarRating value={review.rating} />
                  <p className="text-sm text-slate-500">
                    {formatDate(review.createdAt)}
                  </p>
                  {isOwn && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      Your review
                    </span>
                  )}
                </div>

                {review.comment && (
                  <p className="text-slate-600">{review.comment}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-lg bg-white p-4 shadow-sm sm:p-6">
        {!user ? (
          <p className="text-slate-600">
            <Link className="text-blue-700 underline" to="/login">
              Log in
            </Link>{" "}
            to write a review.
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <h3 className="mb-3 text-lg font-semibold">
              {ownReview ? "Edit your review" : "Write a review"}
            </h3>

            <fieldset className="mb-4">
              <legend className="mb-1 text-sm text-slate-700">
                Your rating
              </legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label key={value} className="cursor-pointer text-2xl">
                    <input
                      type="radio"
                      name="rating"
                      value={value}
                      checked={selectedRating === value}
                      onChange={() => setSelectedRating(value)}
                      className="sr-only"
                      aria-label={`${value} star${value === 1 ? "" : "s"}`}
                    />
                    <span
                      aria-hidden="true"
                      className={
                        value <= selectedRating
                          ? "text-amber-500"
                          : "text-slate-300"
                      }
                    >
                      ★
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mb-4">
              <label
                htmlFor="review-comment"
                className="mb-1 block text-sm text-slate-700"
              >
                Comment (optional)
              </label>
              <textarea
                id="review-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={MAX_COMMENT_LENGTH}
                rows={3}
                className="w-full rounded-lg border border-slate-300 p-2"
                placeholder="What did you think of this product?"
              />
            </div>

            {formError && (
              <p role="alert" className="mb-3 text-sm text-red-500">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? "Saving…"
                  : ownReview
                    ? "Update review"
                    : "Submit review"}
              </Button>

              {ownReview && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting…" : "Delete my review"}
                </Button>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
};

export default ProductReviews;
