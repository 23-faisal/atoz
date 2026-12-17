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

  // A malformed identifier or value that Mongoose could not cast is a client
  // error; never echo the rejected value or internal field path back.
  if (error?.name === "CastError") {
    return errorHandler(400, "Invalid request value");
  }

  // A unique index rejected the write; that is a conflict, not a server error.
  if (error?.code === 11000) {
    const fields = Object.keys(error.keyPattern || error.keyValue || {});
    const field = fields[0] || "value";

    return errorHandler(
      409,
      `A record with this ${field} already exists`,
      [{ field, message: `${field} is already in use` }]
    );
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
