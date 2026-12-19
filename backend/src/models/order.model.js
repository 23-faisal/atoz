import mongoose from "mongoose";

export const ORDER_STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export const PAYMENT_METHODS = ["cod", "sslcommerz"];

export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    // Snapshot the product at purchase time so later catalogue edits do not
    // rewrite order history.
    name: { type: String, required: true, trim: true },
    image: { type: String },
    price: { type: Number, required: true, min: 0 },
    size: { type: String },
    color: { type: String },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, required: true, default: "Bangladesh", trim: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => items.length > 0,
        message: "An order must contain at least one item",
      },
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },
    payment: {
      method: {
        type: String,
        enum: PAYMENT_METHODS,
        default: "cod",
      },
      status: {
        type: String,
        enum: PAYMENT_STATUSES,
        default: "pending",
      },
      transactionId: { type: String },
      reference: { type: String },
      gatewayUrl: { type: String },
      paidAt: { type: Date },
      // Set when money was taken for an order that can no longer be
      // fulfilled; an admin clears it once the refund is issued.
      needsRefund: { type: Boolean, default: false },
      refundedAt: { type: Date },
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "pending",
      index: true,
    },
    itemsPrice: { type: Number, required: true, min: 0, default: 0 },
    discountAmount: { type: Number, required: true, min: 0, default: 0 },
    couponCode: { type: String, trim: true, uppercase: true },
    shippingPrice: { type: Number, required: true, min: 0, default: 0 },
    taxPrice: { type: Number, required: true, min: 0, default: 0 },
    totalPrice: { type: Number, required: true, min: 0, default: 0 },
    // Track whether this order took units out of stock, and whether those
    // units have been returned. This keeps cancellation idempotent.
    stockReserved: { type: Boolean, default: false },
    stockRestored: { type: Boolean, default: false },
    // Hidden single-flight fields prevent concurrent payment-session requests
    // from creating multiple gateway sessions for the same order.
    paymentSessionLockToken: { type: String, select: false },
    paymentSessionLockExpiresAt: { type: Date, select: false },
  },
  { timestamps: true }
);

// Customer order history (also covers the user prefix) and global admin
// newest-first listings.
orderSchema.index({ user: 1, createdAt: -1, _id: -1 });
orderSchema.index({ createdAt: -1, _id: -1 });

// SSLCommerz IPN lookups by transaction id; sparse because unpaid orders may
// not have one yet.
orderSchema.index({ "payment.transactionId": 1 }, { sparse: true });

const Order = mongoose.model("Order", orderSchema);

export default Order;
