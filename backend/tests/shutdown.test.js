import { EventEmitter } from "node:events";
import mongoose from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";

import { disconnectMongoDB } from "../src/config/connectDB.js";
import {
  createShutdownHandler,
  DEFAULT_SHUTDOWN_TIMEOUT_MS,
  registerShutdownHandlers,
} from "../src/server.js";

const logger = () => ({ log: vi.fn(), error: vi.fn() });

const fakeServer = (overrides = {}) => ({
  close: vi.fn((callback) => callback()),
  closeIdleConnections: vi.fn(),
  closeAllConnections: vi.fn(),
  ...overrides,
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("createShutdownHandler", () => {
  it("closes the HTTP server, disconnects MongoDB, and exits zero", async () => {
    const order = [];
    const server = fakeServer({
      close: vi.fn((callback) => {
        order.push("close");
        callback();
      }),
      closeIdleConnections: vi.fn(() => {
        order.push("closeIdleConnections");
      }),
    });
    const disconnect = vi.fn(async () => {
      order.push("disconnect");
    });
    const exit = vi.fn();
    const log = logger();
    const shutdown = createShutdownHandler({
      server,
      disconnect,
      logger: log,
      exit,
    });

    await shutdown("SIGTERM");

    expect(order).toEqual(["close", "closeIdleConnections", "disconnect"]);
    expect(exit).toHaveBeenCalledWith(0);
    expect(log.log).toHaveBeenCalledWith(
      "Received SIGTERM; shutting down gracefully"
    );
    expect(log.log).toHaveBeenCalledWith("Graceful shutdown complete");
  });

  it("ignores repeated signals while shutdown is in progress", async () => {
    const server = fakeServer();
    const disconnect = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdownHandler({
      server,
      disconnect,
      logger: logger(),
      exit,
    });

    await Promise.all([shutdown("SIGTERM"), shutdown("SIGINT")]);

    expect(server.close).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("still closes the database when the HTTP server fails to close", async () => {
    const server = fakeServer({
      close: vi.fn((callback) => callback(new Error("close failed"))),
    });
    const disconnect = vi.fn(async () => {});
    const exit = vi.fn();
    const log = logger();
    const shutdown = createShutdownHandler({
      server,
      disconnect,
      logger: log,
      exit,
    });

    await shutdown("SIGTERM");

    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(log.error).toHaveBeenCalledWith(
      "Error closing HTTP server: close failed"
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("clears the shutdown timeout after a normal close", async () => {
    vi.useFakeTimers();
    const server = fakeServer();
    const disconnect = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdownHandler({
      server,
      disconnect,
      logger: logger(),
      exit,
    });

    await shutdown("SIGTERM");
    await vi.advanceTimersByTimeAsync(DEFAULT_SHUTDOWN_TIMEOUT_MS);

    expect(server.closeAllConnections).not.toHaveBeenCalled();
    expect(exit).toHaveBeenCalledWith(0);
  });

  it("force-closes connections and exits non-zero after the timeout", async () => {
    vi.useFakeTimers();
    const server = fakeServer({
      close: vi.fn(), // Never calls back, simulating a stuck request.
    });
    const disconnect = vi.fn(async () => {});
    const exit = vi.fn();
    const log = logger();
    const shutdown = createShutdownHandler({
      server,
      disconnect,
      logger: log,
      exit,
      timeoutMs: 250,
    });

    const pending = shutdown("SIGTERM");
    await vi.advanceTimersByTimeAsync(249);
    expect(server.closeAllConnections).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await pending;

    expect(server.closeAllConnections).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(log.error).toHaveBeenCalledWith(
      "Error closing HTTP server: Timed out closing HTTP server after 250ms"
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("exits non-zero when the database fails to close", async () => {
    const server = fakeServer();
    const disconnect = vi.fn(async () => {
      throw new Error("disconnect failed");
    });
    const exit = vi.fn();
    const log = logger();
    const shutdown = createShutdownHandler({
      server,
      disconnect,
      logger: log,
      exit,
    });

    await shutdown("SIGINT");

    expect(log.error).toHaveBeenCalledWith(
      "Error closing database connection: disconnect failed"
    );
    expect(exit).toHaveBeenCalledWith(1);
  });
});

describe("registerShutdownHandlers", () => {
  it("handles SIGTERM/SIGINT and removes listeners on dispose", async () => {
    const target = new EventEmitter();
    const server = fakeServer();
    const disconnect = vi.fn(async () => {});
    let resolveExit;
    const exited = new Promise((resolve) => {
      resolveExit = resolve;
    });
    const exit = vi.fn((code) => resolveExit(code));

    const registration = registerShutdownHandlers({
      server,
      disconnect,
      target,
      logger: logger(),
      exit,
    });

    expect(target.listenerCount("SIGTERM")).toBe(1);
    expect(target.listenerCount("SIGINT")).toBe(1);

    target.emit("SIGTERM");

    expect(await exited).toBe(0);
    expect(disconnect).toHaveBeenCalledTimes(1);

    registration.dispose();

    expect(target.listenerCount("SIGTERM")).toBe(0);
    expect(target.listenerCount("SIGINT")).toBe(0);
  });
});

describe("disconnectMongoDB", () => {
  it("skips disconnecting when MongoDB is already disconnected", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(0);
    const disconnectSpy = vi.spyOn(mongoose, "disconnect");

    await disconnectMongoDB();

    expect(disconnectSpy).not.toHaveBeenCalled();
  });

  it("disconnects an active MongoDB connection", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(1);
    const disconnectSpy = vi
      .spyOn(mongoose, "disconnect")
      .mockResolvedValue(undefined);

    await disconnectMongoDB();

    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
