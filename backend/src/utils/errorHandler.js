import { ZodError } from "zod";

const errorHandler = (statusCode, message, details) => {
  const error = new Error(message || "Internal Server Error");
  error.statusCode = statusCode || 500;
  if (details) {
    error.details = details;
  }
  return error;
};

const toDetails = (issues) =>
  issues.map(({ field, message }) => ({ field, message }));

const normalizeError = (error) => {
  // Zod validation failures describe invalid client input.
  if (error instanceof ZodError) {
    const details = toDetails(
      error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : "body",
        message: issue.message,
      }))
    );

    return errorHandler(400, "Validation failed", details);
  }

  // Mongoose schema validation failures are also client input errors.
  if (error?.name === "ValidationError" && error.errors) {
    const details = toDetails(
      Object.values(error.errors).map((issue) => ({
        field: issue.path || "body",
        message: issue.message,
      }))
    );

    return errorHandler(400, "Validation failed", details);
  }

  const statusCode = error?.statusCode || 500;

  // Do not leak internal failure details to clients.
  if (statusCode >= 500) {
    return errorHandler(500, "Internal Server Error");
  }

  return errorHandler(statusCode, error?.message || "Request failed");
};

export { normalizeError };
export default errorHandler;
