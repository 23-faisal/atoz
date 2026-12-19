import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    name: { type: String },
    image: { type: String },
    price: { type: Number },
    size: { type: String },
    color: { type: String },
    quantity: {
      type: Number,
      default: 1,
    },
  }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    guestId: { type: String },
    products: [cartItemSchema],
    totalPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    // Hidden claim fields prevent concurrent checkouts from consuming the same
    // cart and allow cleanup if a checkout process fails mid-way.
    checkoutLockToken: { type: String, select: false },
    checkoutLockExpiresAt: { type: Date, select: false },
    // Hidden claim fields prevent concurrent login merges from applying the
    // same guest lines twice while still allowing mutations to detect a merge.
    mergeLockToken: { type: String, select: false },
    mergeLockExpiresAt: { type: Date, select: false },
    // Optimistic revision used by read-recalculate-write cart refreshes so a
    // stale recalculation can never overwrite a concurrent mutation.
    cartRevision: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

// Carts are always looked up by owner: the signed-in user or the guest id.
// Enforcing one cart per owner also makes concurrent upserts race-safe.
cartSchema.index({ user: 1 }, { unique: true, sparse: true });
cartSchema.index({ guestId: 1 }, { unique: true, sparse: true });

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;
