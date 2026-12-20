import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectAccessible } from "@/test/axe";

vi.mock("@/hooks/useOrders", () => ({
  useCreateOrder: vi.fn(),
}));
vi.mock("@/hooks/useCoupons", () => ({
  useValidateCoupon: vi.fn(),
}));
vi.mock("@/hooks/useAddresses", () => ({
  useAddresses: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import CheckOut from "@/components/Cart/CheckOut";
import { useCreateOrder } from "@/hooks/useOrders";
import { useValidateCoupon } from "@/hooks/useCoupons";
import { useAddresses } from "@/hooks/useAddresses";
import { toast } from "sonner";
import useAuthStore from "@/store/authStore";
import useCartStore from "@/store/cartStore";

const authInitialState = useAuthStore.getState();
const cartInitialState = useCartStore.getState();

const makeLine = (overrides = {}) => ({
  _id: "line-1",
  productId: "p1",
  name: "Cart Shirt",
  image: "https://example.com/shirt.jpg",
  price: 1000,
  size: "M",
  color: "Red",
  quantity: 2,
  ...overrides,
});

const makeCart = (products, totalPrice) => ({
  _id: "cart-1",
  products,
  totalPrice,
});

let mutateAsync;
let fetchCart;
let savedAddresses;
let validateCoupon;

const renderCheckout = () =>
  render(
    <MemoryRouter initialEntries={["/checkout"]}>
      <Routes>
        <Route path="/checkout" element={<CheckOut />} />
        <Route
          path="/orders/:orderId/confirmation"
          element={<div>Order confirmation route</div>}
        />
      </Routes>
    </MemoryRouter>
  );

const fillShippingAddress = () => {
  fireEvent.change(screen.getByPlaceholderText("First Name"), {
    target: { value: "Test" },
  });
  fireEvent.change(screen.getByPlaceholderText("Last Name"), {
    target: { value: "Buyer" },
  });
  fireEvent.change(screen.getByPlaceholderText("Address"), {
    target: { value: "1 Main Street" },
  });
  fireEvent.change(screen.getByPlaceholderText("City"), {
    target: { value: "Dhaka" },
  });
  fireEvent.change(screen.getByPlaceholderText("Postal Code"), {
    target: { value: "1200" },
  });
  fireEvent.change(screen.getByPlaceholderText("Country"), {
    target: { value: "Bangladesh" },
  });
  fireEvent.change(screen.getByPlaceholderText("Phone"), {
    target: { value: "01700000000" },
  });
};

beforeEach(() => {
  vi.clearAllMocks();

  mutateAsync = vi.fn().mockResolvedValue({
    success: true,
    order: { _id: "order-1", totalPrice: 2500 },
  });
  fetchCart = vi.fn().mockResolvedValue(makeCart([], 0));
  useCreateOrder.mockReturnValue({ mutateAsync, isPending: false });

  validateCoupon = vi.fn().mockResolvedValue({
    success: true,
    coupon: { code: "SAVE10" },
    itemsPrice: 2000,
    discountAmount: 200,
    totalPrice: 1800,
  });
  useValidateCoupon.mockReturnValue({
    mutateAsync: validateCoupon,
    isPending: false,
  });

  savedAddresses = [];
  useAddresses.mockReturnValue({ data: savedAddresses });

  useAuthStore.setState(
    {
      ...authInitialState,
      user: {
        _id: "user-1",
        name: "Test Buyer",
        email: "buyer@example.com",
        role: "customer",
      },
      initialized: true,
      loading: false,
      error: null,
    },
    true
  );

  useCartStore.setState(
    {
      ...cartInitialState,
      cart: makeCart(
        [makeLine(), makeLine({ _id: "line-2", name: "Cart Cap", price: 500, quantity: 1 })],
        2500
      ),
      loading: false,
      mutating: false,
      error: null,
      fetchCart,
    },
    true
  );
});

describe("CheckOut", () => {
  it("shows the real cart lines, total, and the signed-in email", () => {
    renderCheckout();

    expect(screen.getByText("Cart Shirt")).toBeInTheDocument();
    expect(screen.getByText("Cart Cap")).toBeInTheDocument();
    expect(screen.getByText("$ 2,000")).toBeInTheDocument();
    expect(screen.getByText("$ 500")).toBeInTheDocument();
    expect(screen.getByText("$ 2,500")).toBeInTheDocument();
    expect(screen.getByDisplayValue("buyer@example.com")).toBeDisabled();
    expect(screen.getByText("Cash on delivery")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("requires the shipping address before submitting", async () => {
    renderCheckout();

    fireEvent.click(screen.getByRole("button", { name: "Place Order" }));

    expect(await screen.findByText("First name is required")).toBeInTheDocument();
    expect(screen.getByText("Address is required")).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("creates the order, refreshes the cart, and confirms the order", async () => {
    renderCheckout();
    fillShippingAddress();

    fireEvent.click(screen.getByRole("button", { name: "Place Order" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));

    expect(mutateAsync).toHaveBeenCalledWith({
      shippingAddress: {
        fullName: "Test Buyer",
        phone: "01700000000",
        address: "1 Main Street",
        city: "Dhaka",
        postalCode: "1200",
        country: "Bangladesh",
      },
      payment: { method: "cod" },
    });

    expect(toast.success).toHaveBeenCalledWith("Order placed successfully!");
    expect(fetchCart).toHaveBeenCalledTimes(1);

    // COD orders land on the confirmation route so the summary survives a
    // refresh.
    expect(
      await screen.findByText("Order confirmation route")
    ).toBeInTheDocument();
  });

  it("applies a coupon and sends the code with the order", async () => {
    renderCheckout();

    fireEvent.change(screen.getByLabelText("Coupon code"), {
      target: { value: " save10 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(
      await screen.findByRole("status")
    ).toHaveTextContent("Coupon SAVE10 applied");
    expect(validateCoupon).toHaveBeenCalledWith("save10");
    expect(screen.getByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText("- $ 200")).toBeInTheDocument();
    expect(screen.getByText("$ 1,800")).toBeInTheDocument();

    fillShippingAddress();
    fireEvent.click(screen.getByRole("button", { name: "Place Order" }));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ couponCode: "SAVE10" })
      )
    );
  });

  it("shows coupon errors without blocking checkout", async () => {
    validateCoupon.mockRejectedValue(new Error("This coupon has expired"));
    renderCheckout();

    fireEvent.change(screen.getByLabelText("Coupon code"), {
      target: { value: "OLD10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This coupon has expired"
    );
    expect(
      screen.getByRole("button", { name: "Place Order" })
    ).toBeEnabled();
  });

  it("shows API errors and keeps the form filled in", async () => {
    mutateAsync.mockRejectedValue(
      new Error("Only 1 item(s) of Cart Shirt are available")
    );
    renderCheckout();
    fillShippingAddress();

    fireEvent.click(screen.getByRole("button", { name: "Place Order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Only 1 item(s) of Cart Shirt are available"
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Only 1 item(s) of Cart Shirt are available"
    );
    expect(fetchCart).not.toHaveBeenCalled();
    expect(screen.queryByText("Order placed")).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Test")).toBeInTheDocument();
  });

  it("disables submitting when the cart is empty", () => {
    useCartStore.setState({ cart: makeCart([], 0) });

    renderCheckout();

    expect(screen.getByText("Your cart is empty.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Place Order" })).toBeDisabled();
  });

  it("prefills the shipping form from the default saved address", () => {
    savedAddresses = [
      {
        _id: "address-1",
        label: "Home",
        fullName: "Test Buyer",
        phone: "01700000000",
        address: "9 Saved Road",
        city: "Sylhet",
        postalCode: "3100",
        country: "Bangladesh",
        isDefault: true,
      },
    ];
    useAddresses.mockReturnValue({ data: savedAddresses });

    renderCheckout();

    expect(screen.getByText("Saved addresses")).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("First Name")).toHaveValue("Test");
    expect(screen.getByPlaceholderText("Last Name")).toHaveValue("Buyer");
    expect(screen.getByPlaceholderText("Address")).toHaveValue("9 Saved Road");
    expect(screen.getByPlaceholderText("City")).toHaveValue("Sylhet");
    expect(screen.getByPlaceholderText("Postal Code")).toHaveValue("3100");
    expect(screen.getByPlaceholderText("Phone")).toHaveValue("01700000000");
  });

  it("fills the form from a saved address the customer picks", () => {
    savedAddresses = [
      {
        _id: "address-1",
        label: "Home",
        fullName: "Test Buyer",
        phone: "01700000000",
        address: "9 Saved Road",
        city: "Sylhet",
        postalCode: "3100",
        country: "Bangladesh",
        isDefault: true,
      },
      {
        _id: "address-2",
        label: "Office",
        fullName: "Test Buyer",
        phone: "01800000000",
        address: "1 Office Park",
        city: "Chattogram",
        postalCode: "4000",
        country: "Bangladesh",
        isDefault: false,
      },
    ];
    useAddresses.mockReturnValue({ data: savedAddresses });

    renderCheckout();

    fireEvent.click(screen.getByRole("button", { name: "Use Office" }));

    expect(screen.getByPlaceholderText("Address")).toHaveValue(
      "1 Office Park"
    );
    expect(screen.getByPlaceholderText("City")).toHaveValue("Chattogram");
    expect(screen.getByPlaceholderText("Postal Code")).toHaveValue("4000");
    expect(screen.getByPlaceholderText("Phone")).toHaveValue("01800000000");
  });

  it("hides saved addresses when the customer has none", () => {
    renderCheckout();

    expect(screen.queryByText("Saved addresses")).not.toBeInTheDocument();
  });

  it("has no serious or critical axe violations", async () => {
    renderCheckout();

    await expectAccessible();
  });
  it("has no serious or critical axe violations with saved addresses", async () => {
    savedAddresses = [
      {
        _id: "address-1",
        label: "Home",
        fullName: "Test Buyer",
        phone: "01700000000",
        address: "9 Saved Road",
        city: "Sylhet",
        postalCode: "3100",
        country: "Bangladesh",
        isDefault: true,
      },
    ];
    useAddresses.mockReturnValue({ data: savedAddresses });

    renderCheckout();

    await expectAccessible();
  });
});
