import "./App.css";
import { lazy } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import UserLayout from "./components/Layout/UserLayout";
import { Toaster } from "./components/ui/sonner";
import AdminLayout from "./components/Admin/AdminLayout";
import ProtectedRoute from "./components/Common/ProtectedRoute";
import { useKeepAlive } from "./hooks/useKeepAlive";

// Pages are split per route so the initial download only carries the shell and
// the first screen. Layouts stay eager so navigation keeps its chrome mounted.
const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const CollectionPage = lazy(() => import("./pages/CollectionPage"));
const ProductDetails = lazy(
  () => import("./components/Products/ProductDetails")
);
const CheckOutPage = lazy(() => import("./pages/CheckOutPage"));
const OrderConfirmationPage = lazy(
  () => import("./pages/OrderConfirmationPage")
);
const WishlistPage = lazy(() => import("./pages/WishlistPage"));
const AdminHomePage = lazy(() => import("./pages/AdminHomePage"));
const AdminUserManagement = lazy(() => import("./pages/AdminUserManagement"));
const AdminProductsManagement = lazy(
  () => import("./pages/AdminProductsManagement")
);
const AdminEditProductPage = lazy(
  () => import("./pages/AdminEditProductPage")
);
const AdminOrderManagementPage = lazy(
  () => import("./pages/AdminOrderManagementPage")
);
const AdminAuditLogPage = lazy(() => import("./pages/AdminAuditLogPage"));
const AdminCouponManagementPage = lazy(
  () => import("./pages/AdminCouponManagementPage")
);
const AdminCouponFormPage = lazy(() => import("./pages/AdminCouponFormPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function App() {
  useKeepAlive();

  return (
    <>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* user layout */}
          <Route path="/" element={<UserLayout />}>
            <Route index element={<HomePage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path="verify-email" element={<VerifyEmailPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="profile" element={<ProfilePage />} />
              <Route path="checkout" element={<CheckOutPage />} />
              <Route path="wishlist" element={<WishlistPage />} />
              <Route
                path="orders/:orderId/confirmation"
                element={<OrderConfirmationPage />}
              />
            </Route>
            <Route
              path="collections/:collection"
              element={<CollectionPage />}
            />
            {/* Route for product details page with dynamic productId */}
            <Route path="product/:productId" element={<ProductDetails />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* admin layout */}
          <Route element={<ProtectedRoute requireAdmin />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminHomePage />} />
              <Route path="users" element={<AdminUserManagement />} />
              <Route path="products" element={<AdminProductsManagement />} />
              <Route path="products/new" element={<AdminEditProductPage />} />
              <Route
                path="products/:productId/edit"
                element={<AdminEditProductPage />}
              />
              <Route path="orders" element={<AdminOrderManagementPage />} />
              <Route path="coupons" element={<AdminCouponManagementPage />} />
              <Route path="coupons/new" element={<AdminCouponFormPage />} />
              <Route
                path="coupons/:couponId/edit"
                element={<AdminCouponFormPage />}
              />
              <Route path="audit-logs" element={<AdminAuditLogPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>

        <Toaster position="top-right" />
      </Router>
    </>
  );
}

export default App;
