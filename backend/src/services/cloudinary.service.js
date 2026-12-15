import { v2 as cloudinary } from "cloudinary";
import errorHandler from "../utils/errorHandler.js";

/**
 * Cloudinary credentials live only on the server.
 */
export const getCloudinaryConfig = (env = process.env) => ({
  cloudName: env.CLOUDINARY_CLOUD_NAME,
  apiKey: env.CLOUDINARY_API_KEY,
  apiSecret: env.CLOUDINARY_API_SECRET,
});

export const isCloudinaryConfigured = (env = process.env) =>
  Object.values(getCloudinaryConfig(env)).every(Boolean);

/**
 * Upload an in-memory image buffer to Cloudinary.
 *
 * The stream API avoids writing temporary files to disk. The returned object
 * contains only what the product model stores.
 *
 * @param {Buffer} buffer
 * @param {{ folder?: string }} [options]
 * @returns {Promise<{ url: string, publicId: string }>}
 */
export const uploadImageBuffer = async (
  buffer,
  { folder = "atoz/products" } = {}
) => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();

  if (!cloudName || !apiKey || !apiSecret) {
    throw errorHandler(503, "Image uploads are not configured");
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw errorHandler(400, "Image file is required");
  }

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, uploadResult) => {
        if (error || !uploadResult) {
          return reject(errorHandler(502, "Image upload failed"));
        }

        return resolve(uploadResult);
      }
    );

    stream.end(buffer);
  });

  if (!result.secure_url) {
    throw errorHandler(502, "Image upload failed");
  }

  return { url: result.secure_url, publicId: result.public_id };
};
