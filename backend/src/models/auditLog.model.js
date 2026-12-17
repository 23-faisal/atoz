import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    method: { type: String, required: true },
    path: { type: String, required: true },
    status: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Newest-first global and per-admin lookups, including the `_id` tiebreaker
// used by the paginated list sort.
auditLogSchema.index({ createdAt: -1, _id: -1 });
auditLogSchema.index({ admin: 1, createdAt: -1, _id: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
