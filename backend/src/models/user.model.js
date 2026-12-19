import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      trim: true,
      default: "",
      maxLength: 30,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxLength: 80,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxLength: 30,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxLength: 200,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxLength: 80,
    },
    postalCode: {
      type: String,
      trim: true,
      default: "",
      maxLength: 20,
    },
    country: {
      type: String,
      trim: true,
      default: "Bangladesh",
      maxLength: 80,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minLength: 3,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      // Keep model validation aligned with the Zod API schemas so valid
      // addresses such as plus-tagged or long-TLD emails are accepted.
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address",
      ],
    },
    password: {
      type: String,
      required: true,
      minLength: 6,
    },
    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer",
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    // Only the SHA-256 hash of the verification token is stored. The raw
    // token belongs in the emailed link and is never persisted or logged.
    emailVerificationTokenHash: {
      type: String,
      select: false,
    },
    emailVerificationTokenExpiresAt: {
      type: Date,
      select: false,
    },
    // Password-reset tokens are stored only as SHA-256 hashes. The raw token
    // belongs in the emailed link and is never persisted or logged.
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetTokenExpiresAt: {
      type: Date,
      select: false,
    },
    // Incremented to invalidate every access token issued before a global
    // sign-out. Embedded in the JWT and checked on each authenticated request.
    tokenVersion: {
      type: Number,
      default: 0,
    },
    addresses: {
      type: [addressSchema],
      default: [],
    },
    // Hashed refresh tokens (one per signed-in device). Never selected by
    // default so serialised users can never leak a session.
    refreshTokens: {
      type: [refreshTokenSchema],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

// Admin user listing sorts newest-first, optionally filtered by role.
userSchema.index({ createdAt: -1, _id: -1 });
userSchema.index({ role: 1, createdAt: -1, _id: -1 });

// Refresh/logout lookups query the embedded token hashes across users.
userSchema.index({ "refreshTokens.tokenHash": 1 }, { sparse: true });
userSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });
userSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

const User = mongoose.model("User", userSchema);

export default User;
