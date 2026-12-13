import { Navigate, Outlet, useLocation } from "react-router-dom";
import useAuthStore from "@/store/authStore";

/**
 * Route guard for authenticated and admin-only pages.
 *
 * Waits for the startup session bootstrap before deciding, so a valid cookie
 * is never treated as logged out during the first render.
 *
 * @param {object} props
 * @param {boolean} [props.requireAdmin] Require the `admin` role as well.
 */
const ProtectedRoute = ({ requireAdmin = false }) => {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const initialized = useAuthStore((state) => state.initialized);
  const location = useLocation();

  if (!initialized || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p role="status" className="text-slate-600">
          Loading…
        </p>
      </div>
    );
  }

  if (!user) {
    // Remember where the user wanted to go so login can return them there.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requireAdmin && user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
