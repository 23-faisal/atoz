import { afterEach, describe, expect, it, vi } from "vitest";
import { startServer } from "../src/server.js";

describe("startServer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("connects to the database before accepting connections", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});

    const order = [];
    const connect = vi.fn(async () => {
      order.push("connect");
    });
    const listen = vi.fn((port, callback) => {
      order.push("listen");
      callback();
      return { close: vi.fn() };
    });

    await startServer({ connect, serverApp: { listen }, port: 4321 });

    expect(order).toEqual(["connect", "listen"]);
    expect(listen).toHaveBeenCalledWith(4321, expect.any(Function));
  });

  it("rejects and does not listen when the connection fails", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});

    const connect = vi.fn(async () => {
      throw new Error("connection refused");
    });
    const listen = vi.fn();

    await expect(
      startServer({ connect, serverApp: { listen }, port: 4321 })
    ).rejects.toThrow("connection refused");

    expect(listen).not.toHaveBeenCalled();
  });

  it("rejects a missing JWT_SECRET before connecting", async () => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "";
    const connect = vi.fn();
    const listen = vi.fn();

    try {
      await expect(
        startServer({ connect, serverApp: { listen }, port: 4321 })
      ).rejects.toThrow("JWT_SECRET is required");
    } finally {
      if (previous === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = previous;
      }
    }

    expect(connect).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();
  });

  it("rejects a malformed TRUST_PROXY value before connecting", async () => {
    const previous = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = "true";
    const connect = vi.fn();
    const listen = vi.fn();

    try {
      await expect(
        startServer({ connect, serverApp: { listen }, port: 4321 })
      ).rejects.toThrow("Invalid TRUST_PROXY value");
    } finally {
      if (previous === undefined) {
        delete process.env.TRUST_PROXY;
      } else {
        process.env.TRUST_PROXY = previous;
      }
    }

    expect(connect).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();
  });

  it("rejects a malformed COOKIE_SAME_SITE value before connecting", async () => {
    const previous = process.env.COOKIE_SAME_SITE;
    process.env.COOKIE_SAME_SITE = "invalid";
    const connect = vi.fn();
    const listen = vi.fn();

    try {
      await expect(
        startServer({ connect, serverApp: { listen }, port: 4321 })
      ).rejects.toThrow("Invalid COOKIE_SAME_SITE value");
    } finally {
      if (previous === undefined) {
        delete process.env.COOKIE_SAME_SITE;
      } else {
        process.env.COOKIE_SAME_SITE = previous;
      }
    }

    expect(connect).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();
  });

  it("validates email configuration before connecting", async () => {
    const connect = vi.fn();
    const listen = vi.fn();
    const validateEmailConfig = vi.fn(() => {
      throw new Error("RESEND_API_KEY and EMAIL_FROM are required in production");
    });

    await expect(
      startServer({
        connect,
        serverApp: { listen },
        port: 4321,
        validateEmailConfig,
      })
    ).rejects.toThrow(
      "RESEND_API_KEY and EMAIL_FROM are required in production"
    );

    expect(connect).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();
  });

  it("validates payment configuration before connecting", async () => {
    const connect = vi.fn();
    const listen = vi.fn();
    const validatePaymentConfig = vi.fn(() => {
      throw new Error("SSLCZ_STORE_ID is required");
    });

    await expect(
      startServer({
        connect,
        serverApp: { listen },
        port: 4321,
        validatePaymentConfig,
      })
    ).rejects.toThrow("SSLCZ_STORE_ID is required");

    expect(connect).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();
  });
});
