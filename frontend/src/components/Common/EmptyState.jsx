const EmptyState = ({ message = "Nothing to show yet.", className = "" }) => (
  <p className={`text-center text-slate-600 my-10 ${className}`}>{message}</p>
);

export default EmptyState;
