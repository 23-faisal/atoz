import { Loader2 } from "lucide-react";

const Loader = ({ message = "Loading…", className = "" }) => (
  <div
    role="status"
    className={`flex flex-col items-center justify-center gap-2 my-10 text-slate-600 ${className}`}
  >
    <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin" />
    <p className="text-center">{message}</p>
  </div>
);

export default Loader;
