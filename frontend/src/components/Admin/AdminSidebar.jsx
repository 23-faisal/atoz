import {
  FaBoxOpen,
  FaClipboardList,
  FaHistory,
  FaSignOutAlt,
  FaStore,
  FaTags,
  FaUser,
} from "react-icons/fa";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../ui/button";
import ThemeToggle from "../Common/ThemeToggle";
import useAuthStore from "@/store/authStore";

const linkClass = "py-3 px-4 rounded flex items-center space-x-2";

// `NavLink` expects a function here; stringifying the function broke the
// active-item highlight.
const navLinkClass = ({ isActive }) =>
  `${linkClass} ${
    isActive
      ? "bg-gray-700 text-white"
      : "text-gray-300 hover:bg-gray-700 hover:text-white"
  }`;

const AdminSidebar = () => {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    setError("");
    setLoggingOut(true);

    try {
      await logout();
      toast.success("Logged out successfully");
      navigate("/login", { replace: true });
    } catch (logoutError) {
      setError(logoutError?.message || "Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };
  return (
    <div className="p-6 ">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link to="/admin" className="text-2xl font-medium text-white">
          atoz
        </Link>
        <ThemeToggle inverted />
      </div>
      <h2 className="text-xl font-medium mb-6 text-center ">Admin Dashboard</h2>

      {/* nav */}

      <nav className="flex flex-col space-y-2 ">
        <NavLink to="/admin/users" className={navLinkClass}>
          <FaUser className="w-6 h-6 " />{" "}
          <span className="ml-4 text-xl ">Users</span>
        </NavLink>
        <NavLink to="/admin/products" className={navLinkClass}>
          <FaBoxOpen className="w-6 h-6 " />{" "}
          <span className="ml-4 text-xl ">Products</span>
        </NavLink>
        <NavLink to="/admin/orders" className={navLinkClass}>
          <FaClipboardList className="w-6 h-6 " />{" "}
          <span className="ml-4 text-xl ">Orders</span>
        </NavLink>
        <NavLink to="/admin/coupons" className={navLinkClass}>
          <FaTags className="w-6 h-6 " />{" "}
          <span className="ml-4 text-xl ">Coupons</span>
        </NavLink>
        <NavLink to="/admin/audit-logs" className={navLinkClass}>
          <FaHistory className="w-6 h-6 " />{" "}
          <span className="ml-4 text-xl ">Audit Log</span>
        </NavLink>

        {/* Opens the customer storefront; there is no separate admin shop page. */}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className={`${linkClass} text-gray-300 hover:bg-gray-700 hover:text-white`}
        >
          <FaStore className="w-6 h-6 " />{" "}
          <span className="ml-4 text-xl ">Shop</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>

        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}

        <Button
          onClick={handleLogout}
          variant="destructive"
          className="text-lg mt-4 "
          disabled={loggingOut}
        >
          <FaSignOutAlt />
          <span>{loggingOut ? "Logging out…" : "Logout"}</span>
        </Button>
      </nav>

      {/*  */}
    </div>
  );
};

export default AdminSidebar;
