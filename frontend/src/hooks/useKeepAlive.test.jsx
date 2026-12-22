import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/health", () => ({
  getHealth: vi.fn(),
}));

import { getHealth } from "@/api/health";
import { KEEP_ALIVE_INTERVAL_MS, useKeepAlive } from "@/hooks/useKeepAlive";

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  getHealth.mockResolvedValue({ success: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useKeepAlive", () => {
  it("pings the API every 14 minutes while mounted", async () => {
    renderHook(() => useKeepAlive());

    expect(KEEP_ALIVE_INTERVAL_MS).toBe(14 * 60 * 1000);
    expect(getHealth).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(KEEP_ALIVE_INTERVAL_MS);
    });
    expect(getHealth).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(KEEP_ALIVE_INTERVAL_MS);
    });
    expect(getHealth).toHaveBeenCalledTimes(2);
  });

  it("stops pinging after unmount", async () => {
    const { unmount } = renderHook(() => useKeepAlive());

    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(KEEP_ALIVE_INTERVAL_MS * 2);
    });
    expect(getHealth).not.toHaveBeenCalled();
  });

  it("ignores background ping failures", async () => {
    getHealth.mockRejectedValue(new Error("offline"));

    renderHook(() => useKeepAlive());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(KEEP_ALIVE_INTERVAL_MS);
    });
    expect(getHealth).toHaveBeenCalledTimes(1);
  });

  it("does not schedule an interval for an invalid duration", async () => {
    renderHook(() => useKeepAlive(0));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(KEEP_ALIVE_INTERVAL_MS);
    });
    expect(getHealth).not.toHaveBeenCalled();
  });
});
