import { createElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, it, vi } from "vitest";

import AdminSidebar from "@/components/Admin/AdminSidebar";
import Footer from "@/components/Common/Footer";
import Navbar from "@/components/Common/Navbar";
import SkipLink from "@/components/Common/SkipLink";
import FilterSidebar from "@/components/Products/FilterSidebar";
import ProductGrid from "@/components/Products/ProductGrid";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import VerifyEmailPage from "@/pages/VerifyEmailPage";
import { expectAccessible } from "@/test/axe";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: () => ({ data: [] }),
  useAddToWishlist: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveFromWishlist: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

beforeEach(() => {
  useAuthStore.setState({ user: null });
  useCartStore.setState({
    cart: { _id: "cart-1", products: [], totalPrice: 0 },
    fetchCart: vi.fn().mockResolvedValue({
      _id: "cart-1",
      products: [],
      totalPrice: 0,
    }),
  });
});

describe("accessibility", () => {
  it("login page has no serious or critical axe violations", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    );

    await expectAccessible(container);
  });

  it("register page has no serious or critical axe violations", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>
    );

    await expectAccessible(container);
  });

  it.each([
    ["/forgot-password", ForgotPasswordPage],
    ["/reset-password?token=reset-token", ResetPasswordPage],
    ["/verify-email", VerifyEmailPage],
  ])(
    "auth email page %s has no serious or critical axe violations",
    async (entry, Page) => {
      const path = entry.split("?")[0];
      const { container } = render(
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path={path} element={createElement(Page)} />
          </Routes>
        </MemoryRouter>
      );

      await expectAccessible(container);
    }
  );

  it("navigation and cart drawer have no serious or critical violations", async () => {
    const { container } = render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    );

    await expectAccessible(container);
  });

  it("footer has no serious or critical axe violations", async () => {
    const { container } = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    await expectAccessible(container);
  });

  it("collection filters have no serious or critical violations", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/collections/all"]}>
        <Routes>
          <Route path="/collections/:collection" element={<FilterSidebar />} />
        </Routes>
      </MemoryRouter>
    );

    await expectAccessible(container);
  });

  it("product grid has no serious or critical axe violations", async () => {
    const { container } = render(
      <MemoryRouter>
        <ProductGrid
          products={[
            {
              _id: "product-1",
              name: "Linen Shirt",
              price: 2500,
              discountPrice: 2100,
              images: [
                {
                  url: "https://example.com/shirt.jpg",
                  altText: "White linen shirt",
                },
              ],
            },
          ]}
        />
      </MemoryRouter>
    );

    await expectAccessible(container);
  });

  it("skip link and main landmark have no serious or critical violations", async () => {
    const { container } = render(
      <div>
        <SkipLink />
        <main id="main-content" tabIndex={-1}>
          <p>Page body</p>
        </main>
      </div>
    );

    await expectAccessible(container);
  });

  it("admin sidebar has no serious or critical axe violations", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/admin/products"]}>
        <AdminSidebar />
      </MemoryRouter>
    );

    await expectAccessible(container);
  });
});
