const RefundBadge = ({ order, className = "" }) => {
  if (order?.status !== "cancelled") {
    return null;
  }

  if (order.payment?.needsRefund) {
    return (
      <span
        className={`inline-block rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-700 ${className}`}
      >
        Refund pending
      </span>
    );
  }

  if (order.payment?.status === "refunded") {
    return (
      <span
        className={`inline-block rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 ${className}`}
      >
        Refunded
      </span>
    );
  }

  return null;
};

export default RefundBadge;
