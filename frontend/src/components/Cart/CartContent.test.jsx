import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CartContent from "@/components/Cart/CartContent";
import useCartStore from "@/store/cartStore";

const initialState = useCartStore.getState();

const makeLine = (overrides = {}) => ({
  _id: "line-1",
  productId: "product-1",
  name: "Cart Shirt",
  image: "https://example.com/shirt.jpg",
  price: 1000,
  size: "M",
  color: "Red",
  quantity: 1,
  ...overrides,
});

const makeCart = (products = [], totalPrice = 0) => ({
  _id: "cart-1",
  products,
  totalPrice,
});

let fetchCart;
let updateItem;
let removeItem;

beforeEach(() => {
  fetchCart = vi.fn().mockResolvedValue(makeCart());
  updateItem = vi.fn().mockResolvedValue(makeCart());
  removeItem = vi.fn().mockResolvedValue(makeCart());

  useCartStore.setState(
    {
      ...initialState,
      cart: makeCart(),
      loading: false,
      mutating: false,
      error: null,
      fetchCart,
      updateItem,
      removeItem,
    },
    true
  );
});

describe("CartContent", () => {
  it("shows an empty state when the cart has no items", () => {
    render(<CartContent />);

    expect(screen.getByText("Your cart is empty.")).toBeInTheDocument();
  });

  it("shows a loader while the first cart request is pending", () => {
    useCartStore.setState({ loading: true });

    render(<CartContent />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading your cart");
  });

  it("renders real lines with their totals and the subtotal", () => {
    useCartStore.setState({
      cart: makeCart(
        [
          makeLine({ _id: "line-1", name: "Cart Shirt", quantity: 2 }),
          makeLine({
            _id: "line-2",
            name: "Cart Jeans",
            price: 500,
            quantity: 1,
          }),
        ],
        2500
      ),
    });

    render(<CartContent />);

    expect(screen.getByRole("heading", { name: "Cart Shirt" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cart Jeans" })).toBeInTheDocument();
    expect(screen.getAllByText("M | Red")).toHaveLength(2);
    expect(screen.getByText("$ 2,000")).toBeInTheDocument();
    expect(screen.getByText("$ 500")).toBeInTheDocument();
    expect(screen.getByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText("$ 2,500")).toBeInTheDocument();
  });

  it("increases a line quantity through the store", () => {
    useCartStore.setState({ cart: makeCart([makeLine({ quantity: 2 })], 2000) });

    render(<CartContent />);

    fireEvent.click(
      screen.getByRole("button", { name: "Increase Cart Shirt quantity" })
    );

    expect(updateItem).toHaveBeenCalledWith("line-1", 3);
  });

  it("decreases a line quantity and blocks decreasing below one", () => {
    useCartStore.setState({ cart: makeCart([makeLine({ quantity: 2 })], 2000) });
    const { rerender } = render(<CartContent />);

    fireEvent.click(
      screen.getByRole("button", { name: "Decrease Cart Shirt quantity" })
    );
    expect(updateItem).toHaveBeenCalledWith("line-1", 1);

    useCartStore.setState({ cart: makeCart([makeLine({ quantity: 1 })], 1000) });
    rerender(<CartContent />);

    expect(
      screen.getByRole("button", { name: "Decrease Cart Shirt quantity" })
    ).toBeDisabled();
  });

  it("removes a line through the store", () => {
    useCartStore.setState({ cart: makeCart([makeLine()], 1000) });

    render(<CartContent />);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove Cart Shirt" })
    );

    expect(removeItem).toHaveBeenCalledWith("line-1");
  });

  it("shows a retryable error when the cart could not be loaded", () => {
    useCartStore.setState({ error: "Could not load the cart" });

    render(<CartContent />);

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the cart");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(fetchCart).toHaveBeenCalledTimes(1);
  });

  it("keeps the items visible when a mutation fails", () => {
    useCartStore.setState({
      cart: makeCart([makeLine()], 1000),
      error: "Only 1 more item(s) can be added",
    });

    render(<CartContent />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Only 1 more item(s) can be added"
    );
    expect(screen.getByRole("heading", { name: "Cart Shirt" })).toBeInTheDocument();
  });

  it("disables quantity controls while a mutation is in flight", () => {
    useCartStore.setState({ cart: makeCart([makeLine({ quantity: 2 })], 2000) });

    render(<CartContent />);

    expect(
      screen.getByRole("button", { name: "Increase Cart Shirt quantity" })
    ).toBeEnabled();

    act(() => {
      useCartStore.setState({ mutating: true });
    });

    expect(
      screen.getByRole("button", { name: "Increase Cart Shirt quantity" })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Decrease Cart Shirt quantity" })
    ).toBeDisabled();
  });
});
