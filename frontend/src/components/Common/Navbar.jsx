import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CgProfile } from "react-icons/cg";
import { IoBagOutline, IoClose } from "react-icons/io5";
import { CgMenuRight } from "react-icons/cg";
import { FaSignOutAlt } from "react-icons/fa";
import { toast } from "sonner";
import SearchBar from "./SearchBar";
import ThemeToggle from "./ThemeToggle";
import CartDrawer from "../Layout/CartDrawer";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

const Navbar = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const fetchCart = useCartStore((state) => state.fetchCart);
  const cartCount = useCartStore((state) =>
    state.cart.products.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    )
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileNavbarOpen, setMobileNavbarOpen] = useState(false);

  const isAdmin = user?.role === "admin";
  const userId = user?._id;

  useEffect(() => {
    fetchCart().catch(() => {
      // The store records the error; the drawer surfaces it when opened.
    });
  }, [fetchCart, userId]);

  const mobileNavbarToggle = () => {
    setMobileNavbarOpen(!mobileNavbarOpen);
  };

  const toggleCartDrawer = () => {
    setDrawerOpen(!drawerOpen);
  };

  const handleLogout = async () => {
    setMobileNavbarOpen(false);

    try {
      await logout();
      toast.success("Logged out successfully");
      navigate("/");
    } catch (error) {
      toast.error(error?.message || "Unable to log out. Please try again.");
    }
  };

  return (
    <>
      <nav className="container mx-auto flex items-center justify-between py-4 px-6  ">
        {/* left */}
        <div>
          <Link to="/" className="text-2xl font-medium">
            atoz
          </Link>
        </div>

        {/* center - Navigation Links */}
        <div className="hidden md:flex space-x-6">
          <Link
            to="/collections/all"
            className="text-slate-700 hover:text-black text-sm font-medium uppercase"
          >
            All
          </Link>
          <Link
            to="/collections/all?gender=Men"
            className="text-slate-700 hover:text-black text-sm font-medium uppercase"
          >
            Men
          </Link>
          <Link
            to="/collections/all?gender=Women"
            className="text-slate-700 hover:text-black text-sm font-medium uppercase"
          >
            Women
          </Link>
          <Link
            to="/collections/all?category=Top%20Wear"
            className="text-slate-700 hover:text-black text-sm font-medium uppercase"
          >
            Top wear
          </Link>
          <Link
            to="/collections/all?category=Bottom%20Wear"
            className="text-slate-700 hover:text-black text-sm font-medium uppercase"
          >
            bottom wear
          </Link>
        </div>

        {/* right - icons */}
        <div className="flex items-center  space-x-4">
          {isAdmin && (
            <Link
              to="/admin"
              className="block rounded bg-hello-red px-2 text-slate-950 hover:bg-hello-red/90"
            >
              Admin
            </Link>
          )}

          <Link
            to={user ? "/profile" : "/login"}
            aria-label={user ? "Your profile" : "Log in"}
            className="text-slate-700 hover:text-black text-sm font-medium uppercase"
          >
            <CgProfile className="w-6 h-6 " />
          </Link>

          <ThemeToggle />

          {user && (
            <Link
              to="/wishlist"
              className="text-slate-700 hover:text-black text-sm font-medium uppercase"
            >
              Wishlist
            </Link>
          )}

          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="text-slate-700 hover:text-black"
            >
              <FaSignOutAlt className="w-5 h-5" />
            </button>
          ) : (
            <div className="hidden md:flex items-center gap-3">
              <Link
                to="/login"
                className="text-slate-700 hover:text-black text-sm font-medium uppercase"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="text-slate-700 hover:text-black text-sm font-medium uppercase"
              >
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={toggleCartDrawer}
            aria-label={drawerOpen ? "Close cart" : "Open cart"}
            aria-expanded={drawerOpen}
            aria-controls="cart-drawer"
            className="relative"
          >
            <IoBagOutline className="h-6 w-6  text-slate-700" />
            {cartCount > 0 && (
              <span
                data-testid="cart-count"
                className="absolute  -top-1 bg-hello-red px-2 rounded-full text-slate-950 "
              >
                {cartCount}
              </span>
            )}
          </button>

          {/* search */}

          <div className="overflow-hidden">
            <SearchBar />
          </div>

          {/* hamburger icon */}
          <button
            type="button"
            aria-label="Open menu"
            onClick={mobileNavbarToggle}
            className="md:hidden"
          >
            <CgMenuRight className="h-6 w-6 text-slate-700" />
          </button>
        </div>
      </nav>
      {/* Cart drawer */}
      <CartDrawer toggleCartDrawer={toggleCartDrawer} drawerOpen={drawerOpen} />

      {/* mobile navigation  */}

      <div
        className={`  fixed top-0 left-0 w-3/4 sm:w-1/2 md:w-1/3 h-full bg-white shadow-lg transform transition-transform duration-300 z-50  ${
          mobileNavbarOpen ? "translate-x-0" : "-translate-x-full "
        }`}
      >
        {/* nav close button */}
        <div className="flex justify-end p-4">
          <button
            type="button"
            aria-label="Close menu"
            onClick={mobileNavbarToggle}
          >
            <IoClose className="h-6 w-6 text-red-600 " />
          </button>
        </div>

        {/* nav menu  */}
        <div className=" ">
          <h2 className="text-xl font-semibold mb-4 border-b-2 pl-4 pb-4 ">
            Menu
          </h2>
          <nav className="space-y-4 p-4  ">
            <Link
              onClick={mobileNavbarToggle}
              to="/collections/all"
              className="uppercase block text-slate-700 "
            >
              all
            </Link>
            <Link
              onClick={mobileNavbarToggle}
              to="/collections/all?gender=Men"
              className="uppercase  block text-slate-700 "
            >
              MEN
            </Link>
            <Link
              onClick={mobileNavbarToggle}
              to="/collections/all?gender=Women"
              className="uppercase block text-slate-700 "
            >
              women
            </Link>
            <Link
              onClick={mobileNavbarToggle}
              to="/collections/all?category=Top%20Wear"
              className="uppercase block text-slate-700 "
            >
              top wear
            </Link>
            <Link
              onClick={mobileNavbarToggle}
              to="/collections/all?category=Bottom%20Wear"
              className="uppercase block text-slate-700 "
            >
              bottom wear
            </Link>

            {user ? (
              <>
                <Link
                  onClick={mobileNavbarToggle}
                  to="/profile"
                  className="uppercase block text-slate-700 "
                >
                  profile
                </Link>
                <Link
                  onClick={mobileNavbarToggle}
                  to="/wishlist"
                  className="uppercase block text-slate-700 "
                >
                  wishlist
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="uppercase block text-slate-700 "
                >
                  logout
                </button>
              </>
            ) : (
              <>
                <Link
                  onClick={mobileNavbarToggle}
                  to="/login"
                  className="uppercase block text-slate-700 "
                >
                  login
                </Link>
                <Link
                  onClick={mobileNavbarToggle}
                  to="/register"
                  className="uppercase block text-slate-700 "
                >
                  register
                </Link>
              </>
            )}

            {isAdmin && (
              <Link
                onClick={mobileNavbarToggle}
                to="/admin"
                className="uppercase block text-slate-700 "
              >
                admin
              </Link>
            )}
          </nav>
        </div>
      </div>
    </>
  );
};

export default Navbar;
