import { api } from "@/lib/api.js";

/**
 * Lightweight liveness call used by the 14-minute keep-alive heartbeat.
 * The endpoint is unauthenticated and excluded from the API rate limiter.
 * A sleeping Render service can take tens of seconds to wake, so this call
 * allows more time than the normal request timeout.
 */
export const getHealth = () =>
  api.get("/health", { timeoutMs: 60000 });
