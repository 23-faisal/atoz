import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("cloudinary", () => ({
  v2: {
    uploader: {
      upload_stream: vi.fn(),
    },
  },
}));

import { v2 as cloudinary } from "cloudinary";
import {
  isCloudinaryConfigured,
  uploadImageBuffer,
} from "../src/services/cloudinary.service.js";

const originalEnv = {
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
};

const configure = () => {
  process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
  process.env.CLOUDINARY_API_KEY = "demo-key";
  process.env.CLOUDINARY_API_SECRET = "demo-secret";
};

beforeEach(() => {
  configure();
  cloudinary.uploader.upload_stream.mockReset();
});

afterEach(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("cloudinary service configuration", () => {
  it("reports whether all credentials are present", () => {
    expect(isCloudinaryConfigured()).toBe(true);

    delete process.env.CLOUDINARY_API_SECRET;

    expect(isCloudinaryConfigured()).toBe(false);
  });

  it("refuses to upload without credentials", async () => {
    delete process.env.CLOUDINARY_API_KEY;

    await expect(uploadImageBuffer(Buffer.from("image"))).rejects.toMatchObject({
      statusCode: 503,
    });
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it("requires a non-empty buffer", async () => {
    await expect(uploadImageBuffer()).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });
});

describe("uploadImageBuffer", () => {
  it("streams the buffer and returns the secure URL", async () => {
    const end = vi.fn();
    cloudinary.uploader.upload_stream.mockImplementation((options, callback) => {
      callback(null, {
        secure_url: "https://res.cloudinary.com/demo/image/upload/shirt.png",
        public_id: "atoz/products/shirt",
      });
      return { end };
    });
    const buffer = Buffer.from("image");

    const image = await uploadImageBuffer(buffer);

    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
      { folder: "atoz/products", resource_type: "image" },
      expect.any(Function)
    );
    expect(end).toHaveBeenCalledWith(buffer);
    expect(image).toEqual({
      url: "https://res.cloudinary.com/demo/image/upload/shirt.png",
      publicId: "atoz/products/shirt",
    });
  });

  it("maps a provider error to a bad-gateway failure", async () => {
    cloudinary.uploader.upload_stream.mockImplementation((options, callback) => {
      callback(new Error("upload failed"));
      return { end: vi.fn() };
    });

    await expect(
      uploadImageBuffer(Buffer.from("image"))
    ).rejects.toMatchObject({ statusCode: 502 });
  });

  it("rejects a result without a secure URL", async () => {
    cloudinary.uploader.upload_stream.mockImplementation((options, callback) => {
      callback(null, { public_id: "atoz/products/shirt" });
      return { end: vi.fn() };
    });

    await expect(
      uploadImageBuffer(Buffer.from("image"))
    ).rejects.toMatchObject({ statusCode: 502 });
  });
});
