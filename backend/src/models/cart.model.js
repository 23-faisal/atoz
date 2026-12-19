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
  },
  { timestamps: true }
);

// Carts are always looked up by owner: the signed-in user or the guest id.
cartSchema.index({ user: 1 }, { sparse: true });
cartSchema.index({ guestId: 1 }, { sparse: true });

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;
