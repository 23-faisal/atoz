import { describe, expect, it, vi } from "vitest";

import {
  buildOrderUrl,
  sendOrderConfirmation,
  sendOrderStatusUpdate,
} from "../src/services/orderNotification.service.js";

const config = { enabled: true, appUrl: "https://shop.example.com/" };
const order = {
  _id: "order-1",
  user: { name: "Ayesha", email: "ayesha@example.com" },
  items: [],
  totalPrice: 1200,
};

const logger = () => ({ warn: vi.fn() });

describe("orderNotification service", () => {
  it("builds a frontend order URL and rejects missing orders", () => {
    expect(buildOrderUrl({ _id: "order-1" }, "https://shop.example.com/")).toBe(
      "https://shop.example.com/orders/order-1/confirmation"
    );
    expect(() => buildOrderUrl({}, "https://shop.example.com")).toThrow(
      "order is required"
    );
  });

  it("injects the confirmation sender and forwards transport options", async () => {
    const send = vi.fn(async () => ({ id: "email-1", skipped: true }));
    const transportOptions = { fetchImpl: vi.fn() };

    const result = await sendOrderConfirmation(order, {
      config,
      send,
      transportOptions,
      logger: logger(),
    });

    expect(result).toEqual({ ok: true, skipped: true });
    expect(send).toHaveBeenCalledWith(
      {
        to: "ayesha@example.com",
        name: "Ayesha",
        order,
        orderUrl: "https://shop.example.com/orders/order-1/confirmation",
      },
      transportOptions
    );
  });

  it("sends status updates with the requested status", async () => {
    const send = vi.fn(async () => ({ id: "email-2", skipped: false }));

    const result = await sendOrderStatusUpdate(order, "shipped", {
      config,
      send,
      logger: logger(),
    });

    expect(result).toEqual({ ok: true, skipped: false });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "ayesha@example.com",
        name: "Ayesha",
        status: "shipped",
      }),
      undefined
    );
  });

  it("logs a secret-free failure and never throws", async () => {
    const warn = vi.fn();
    const send = vi.fn(async () => {
      throw new Error("provider down");
    });

    const result = await sendOrderStatusUpdate(order, "delivered", {
      config,
      send,
      logger: { warn },
    });

    expect(result).toEqual({ ok: false, skipped: false });
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(warn.mock.calls[0][0]);
    expect(logged).toMatchObject({
      level: "warn",
      event: "email_delivery_failed",
      type: "order_status",
      orderId: "order-1",
    });
    expect(JSON.stringify(logged)).not.toContain("ayesha@example.com");
  });

  it("does not call the sender when no recipient can be resolved", async () => {
    const send = vi.fn();
    const warn = vi.fn();

    const result = await sendOrderConfirmation(
      { _id: "order-2", items: [], totalPrice: 0 },
      { config, send, logger: { warn } }
    );

    expect(result).toEqual({ ok: false, skipped: false });
    expect(send).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
