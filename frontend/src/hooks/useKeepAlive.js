import { useEffect } from "react";
import { getHealth } from "@/api/health.js";

// Render free web services sleep after ~15 minutes without traffic.
export const KEEP_ALIVE_INTERVAL_MS = 14 * 60 * 1000;

/**
 * Call the API health endpoint every 14 minutes while the app is open.
 *
 * This is a best-effort heartbeat for open tabs, not a replacement for an
 * external uptime ping. Failures are intentionally ignored so an offline
 * heartbeat never interrupts the UI; real requests still surface errors.
 *
 * @param {number} [intervalMs]
 */
export const useKeepAlive = (intervalMs = KEEP_ALIVE_INTERVAL_MS) => {
  useEffect(() => {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      getHealth().catch(() => {
        // Best-effort background keep-alive.
      });
    }, intervalMs);

    return () => window.clearInterval(intervalId);
  }, [intervalMs]);
};

export default useKeepAlive;
