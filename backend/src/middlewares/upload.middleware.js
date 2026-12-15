import multer from "multer";
import errorHandler from "../utils/errorHandler.js";

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES, files: 1 },
  fileFilter(req, file, callback) {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return callback(
        errorHandler(400, "Only JPEG, PNG, or WebP images are allowed")
      );
    }

    return callback(null, true);
  },
});

/**
 * Accept exactly one image in the `image` field.
 *
 * Multer errors are converted to client errors so an oversized or unexpected
 * upload is a 400 rather than a generic server failure.
 */
export const uploadSingleImage = (req, res, next) =>
  upload.single("image")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(errorHandler(400, "Image must be 5MB or smaller"));
      }

      return next(errorHandler(400, error.message));
    }

    return next(error);
  });
