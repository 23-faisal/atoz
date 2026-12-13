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
});
