import { Button } from "@/components/ui/button";

const ErrorState = ({
  message = "Something went wrong. Please try again.",
  onRetry,
  retryLabel = "Try again",
}) => (
  <div role="alert" className="text-center my-10">
    <p className="mb-4 text-red-700">{message}</p>
    {onRetry && (
      <Button variant="outline" onClick={() => onRetry()}>
        {retryLabel}
      </Button>
    )}
  </div>
);

export default ErrorState;
