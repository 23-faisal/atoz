import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Navbar from "@/components/Common/Navbar";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

const initialState = useAuthStore.getState();
const cartInitialState = useCartStore.getState();

const makeCart = (products = [], totalPrice = 0) => ({
  _id: "cart-1",
  products,
  totalPrice,
});

const makeLine = (overrides = {}) => ({
  _id: "line-1",
  productId: "product-1",
  name: "Cart Shirt",
  price: 1000,
  size: "M",
  color: "Red",
  quantity: 1,
  ...overrides,
});

const customer = {
  _id: "user-1",
  name: "Test Customer",
  email: "customer@example.com",
  role: "user",
};

const admin = { ...customer, _id: "admin-1", role: "admin" };

const renderNavbar = () =>
  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>
  );

const hrefs = (matcher) =>
  screen
    .queryAllByRole("link", { name: matcher })
    .map((link) => link.getAttribute("href"));

beforeEach(() => {
  useAuthStore.setState(initialState, true);
  useCartStore.setState(
    {
      ...cartInitialState,
      cart: makeCart(),
      fetchCart: vi.fn().mockResolvedValue(makeCart()),
    },
    true
  );
});

describe("Navbar links", () => {
  it("points All at the full catalogue", () => {
    renderNavbar();

    expect(hrefs(/^all$/i).length).toBeGreaterThan(0);
    hrefs(/^all$/i).forEach((href) => expect(href).toBe("/collections/all"));
  });

  it("points Men at the male collection", () => {
    renderNavbar();

    expect(hrefs(/^men$/i).length).toBeGreaterThan(0);
    hrefs(/^men$/i).forEach((href) =>
      expect(href).toContain("/collections/all?gender=Men")
    );
  });

  it("points Women at the female collection", () => {
    renderNavbar();

    hrefs(/^women$/i).forEach((href) =>
      expect(href).toContain("/collections/all?gender=Women")
    );
  });

  it("points top wear and bottom wear at their categories", () => {
    renderNavbar();

    hrefs(/^top wear$/i).forEach((href) =>
      expect(href).toContain("/collections/all?category=Top%20Wear")
    );
    hrefs(/^bottom wear$/i).forEach((href) =>
      expect(href).toContain("/collections/all?category=Bottom%20Wear")
    );
  });

  it("links to the profile page when signed in", () => {
    useAuthStore.setState({ user: customer });

    renderNavbar();

    hrefs(/profile/i).forEach((href) => expect(href).toBe("/profile"));
  });
});

describe("Navbar auth state", () => {
  it("shows login and register to guests", () => {
    renderNavbar();

    expect(hrefs(/^login$/i)).toContain("/login");
    expect(hrefs(/^register$/i)).toContain("/register");
    expect(hrefs(/^your profile$/i)).toEqual([]);
    expect(hrefs(/^log in$/i)).toContain("/login");
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("shows the profile link and hides auth links for customers", () => {
    useAuthStore.setState({ user: customer });

    renderNavbar();

    expect(hrefs(/^your profile$/i)).toEqual(["/profile"]);
    expect(hrefs(/^login$/i)).toEqual([]);
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("shows the admin entry point to admins", () => {
    useAuthStore.setState({ user: admin });

    renderNavbar();

    expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute(
      "href",
      "/admin"
    );
  });

  it("offers the theme toggle", () => {
    renderNavbar();

    expect(
      screen.getByRole("button", { name: /switch to .* theme/i })
    ).toBeInTheDocument();
  });

  it("logs out through the auth store", async () => {
    const logout = vi.fn().mockResolvedValue();
    useAuthStore.setState({ user: customer, logout });

    renderNavbar();

    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  });

  it("surfaces a failed logout without crashing", async () => {
    const logout = vi.fn().mockRejectedValue(new Error("Network request failed"));
    useAuthStore.setState({ user: customer, logout });

    renderNavbar();

    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });
});

describe("Navbar cart", () => {
  it("loads the cart when it mounts", async () => {
    const fetchCart = vi.fn().mockResolvedValue(makeCart());
    useCartStore.setState({ fetchCart });

    renderNavbar();

    await waitFor(() => expect(fetchCart).toHaveBeenCalledTimes(1));
  });

  it("shows the total quantity in the cart badge", () => {
    useCartStore.setState({
      cart: makeCart(
        [
          makeLine({ _id: "line-1", quantity: 2 }),
          makeLine({ _id: "line-2", quantity: 1 }),
        ],
        3000
      ),
    });

    renderNavbar();

    expect(screen.getByTestId("cart-count")).toHaveTextContent("3");
  });

  it("hides the badge when the cart is empty", () => {
    renderNavbar();

    expect(screen.queryByTestId("cart-count")).not.toBeInTheDocument();
  });

  it("exposes the cart drawer as a labelled dialog and hides it when closed", () => {
    renderNavbar();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Open cart" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);

    const dialog = screen.getByRole("dialog", { name: "Shopping cart" });
    expect(dialog).toHaveAttribute("id", "cart-drawer");
    expect(dialog).not.toHaveAttribute("inert");

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Close cart" })
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open cart" })
    ).toHaveAttribute("aria-expanded", "false");
  });
});
