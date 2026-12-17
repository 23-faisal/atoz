import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import MyOrders from "./MyOrders";
import AddressBook from "@/components/Profile/AddressBook";
import ChangePassword from "@/components/Profile/ChangePassword";
import useAuthStore from "@/store/authStore";

const ProfilePage = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const logoutAll = useAuthStore((state) => state.logoutAll);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [error, setError] = useState(null);

  const handleLogout = async () => {
    setLoggingOut(true);
    setError(null);

    try {
      await logout();
      toast.success("Logged out successfully");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err?.message || "Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleLogoutAll = async () => {
    setLoggingOutAll(true);
    setError(null);

    try {
      await logoutAll();
      toast.success("Logged out of all sessions");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err?.message || "Unable to log out of all sessions. Please try again."
      );
    } finally {
      setLoggingOutAll(false);
    }
  };

  return (
    <div className="  flex flex-col ">
      <div className=" container mx-auto  p-4 md:p-8 ">
        <div className="flex flex-col md:flex-row md:space-x-6 space-y-6 md:space-y-0 ">
          {/* left section */}
          <div className="w-full md:w-1/3 lg:w-1/4 shadow-md rounded-lg p-6  ">
            <h1 className="text-2xl md:text-3xl font-bold mb-4">
              {user?.name ?? "Account"}
            </h1>
            <p className="text-lg text-slate-600 mb-4">{user?.email ?? ""}</p>

            {error && (
              <p role="alert" className="mb-4 text-sm text-red-500">
                {error}
              </p>
            )}

            <Button
              onClick={handleLogout}
              variant="destructive"
              className="w-full "
              disabled={loggingOut || loggingOutAll}
            >
              {loggingOut ? "Logging out..." : "Log Out"}
            </Button>
            <Button
              onClick={handleLogoutAll}
              variant="outline"
              className="mt-2 w-full"
              disabled={loggingOut || loggingOutAll}
            >
              {loggingOutAll
                ? "Logging out of all sessions..."
                : "Log Out of All Sessions"}
            </Button>
          </div>

          {/* right section - order table */}

          <div className="w-full space-y-6 md:w-2/3 lg:3/4">
            <MyOrders />
            <ChangePassword />
            <AddressBook />
          </div>

          {/*  */}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
