import "./App.css";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import UserLayout from "./components/Layout/UserLayout";
import HomePage from "./pages/HomePage";
import { Toaster } from "./components/ui/sonner";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProfilePage from "./pages/ProfilePage";
import CollectionPage from "./pages/CollectionPage";
import ProductDetails from "./components/Products/ProductDetails";
import CheckOutPage from "./pages/CheckOutPage";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import WishlistPage from "./pages/WishlistPage";
import AdminLayout from "./components/Admin/AdminLayout";
import AdminHomePage from "./pages/AdminHomePage";
import AdminUserManagement from "./pages/AdminUserManagement";
import AdminProductsManagement from "./pages/AdminProductsManagement";
import AdminEditProductPage from "./pages/AdminEditProductPage";
import AdminOrderManagementPage from "./pages/AdminOrderManagementPage";
import ProtectedRoute from "./components/Common/ProtectedRoute";
import NotFoundPage from "./pages/NotFoundPage";

function App() {
  return (
    <>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* user layout */}
          <Route path="/" element={<UserLayout />}>
            <Route index element={<HomePage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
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
              <Route
                path="products/:productId/edit"
                element={<AdminEditProductPage />}
              />
              <Route path="orders" element={<AdminOrderManagementPage />} />
              <Route path="shop" element={<div>Shop </div>} />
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
