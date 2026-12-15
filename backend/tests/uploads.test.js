import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

vi.mock("../src/services/cloudinary.service.js", () => ({
  uploadImageBuffer: vi.fn(),
}));

import { uploadImageBuffer } from "../src/services/cloudinary.service.js";
import { MAX_IMAGE_SIZE_BYTES } from "../src/middlewares/upload.middleware.js";

process.env.JWT_SECRET = "test-upload-secret";

const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
const cachedBinary = path.join(
  os.homedir(),
  ".cache",
  "mongodb-binaries",
  `mongod-x64-ubuntu-${mongoVersion}`
);

let app;
let mongo;
let User;

let adminToken;
let customerToken;

const tinyPng = Buffer.from("89504e470d0a1a0a", "hex");

const signToken = (user) =>
  jwt.sign({ _id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });

const uploadImage = (token = adminToken) => {
  const agent = request(app).post("/api/admin/uploads/image");
  return token ? agent.set("Authorization", `Bearer ${token}`) : agent;
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: existsSync(cachedBinary)
      ? { systemBinary: cachedBinary }
      : { version: mongoVersion },
  });
  await mongoose.connect(mongo.getUri());

  ({ default: app } = await import("../src/app.js"));
  ({ default: User } = await import("../src/models/user.model.js"));

  const admin = await User.create({
    name: "Upload Admin",
    email: "upload-admin@atoz.com",
    password: "hashed-password",
    role: "admin",
  });
  adminToken = signToken(admin);

  const customer = await User.create({
    name: "Upload Customer",
    email: "upload-customer@atoz.com",
    password: "hashed-password",
    role: "customer",
  });
  customerToken = signToken(customer);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
}, 60000);

beforeEach(() => {
  vi.clearAllMocks();
  uploadImageBuffer.mockResolvedValue({
    url: "https://res.cloudinary.com/demo/image/upload/atoz/products/shirt.png",
    publicId: "atoz/products/shirt",
  });
});

describe("POST /api/admin/uploads/image", () => {
  it("requires authentication", async () => {
    const response = await uploadImage(null).attach("image", tinyPng, {
      filename: "shirt.png",
      contentType: "image/png",
    });

    expect(response.status).toBe(401);
    expect(uploadImageBuffer).not.toHaveBeenCalled();
  });

  it("rejects non-admin users", async () => {
    const response = await uploadImage(customerToken).attach(
      "image",
      tinyPng,
      { filename: "shirt.png", contentType: "image/png" }
    );

    expect(response.status).toBe(403);
    expect(uploadImageBuffer).not.toHaveBeenCalled();
  });

  it("rejects a request without a file", async () => {
    const response = await uploadImage();

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Image file is required");
  });

  it("rejects a non-image file before uploading", async () => {
    const response = await uploadImage().attach(
      "image",
      Buffer.from("%PDF-1.4"),
      { filename: "invoice.pdf", contentType: "application/pdf" }
    );

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Only JPEG, PNG, or WebP images are allowed"
    );
    expect(uploadImageBuffer).not.toHaveBeenCalled();
  });

  it("rejects a file over the size limit before uploading", async () => {
    const oversized = Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1, 0);

    const response = await uploadImage().attach("image", oversized, {
      filename: "huge.png",
      contentType: "image/png",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Image must be 5MB or smaller");
    expect(uploadImageBuffer).not.toHaveBeenCalled();
  });

  it("rejects an unexpected file field", async () => {
    const response = await uploadImage().attach("photo", tinyPng, {
      filename: "shirt.png",
      contentType: "image/png",
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain("Unexpected file field");
    expect(uploadImageBuffer).not.toHaveBeenCalled();
  });

  it("uploads an image and returns the secure URL", async () => {
    const response = await uploadImage().attach("image", tinyPng, {
      filename: "shirt.png",
      contentType: "image/png",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      message: "Image uploaded",
      image: {
        url: "https://res.cloudinary.com/demo/image/upload/atoz/products/shirt.png",
        publicId: "atoz/products/shirt",
      },
    });
    expect(uploadImageBuffer).toHaveBeenCalledTimes(1);

    const uploadedBuffer = uploadImageBuffer.mock.calls[0][0];
    expect(Buffer.isBuffer(uploadedBuffer)).toBe(true);
    expect(uploadedBuffer.equals(tinyPng)).toBe(true);
  });

  it("hides provider failures behind a generic error", async () => {
    uploadImageBuffer.mockRejectedValue(new Error("cloudinary exploded"));

    const response = await uploadImage().attach("image", tinyPng, {
      filename: "shirt.png",
      contentType: "image/png",
    });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Internal Server Error");
  });
});
