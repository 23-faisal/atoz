import { create } from "zustand";
import { api, setSessionExpiredHandler } from "@/lib/api.js";
import { getStoredGuestId } from "@/lib/guestId.js";

const extractUser = (payload) => payload?.user ?? null;

/**
 * Build an auth store bound to an API client.
 *
 * The client is injectable so tests can exercise the store without a network.
 * The real app uses the shared `api` client from `lib/api.js`.
 *
 * @param {{ get: Function, post: Function }} client
 */
export const createAuthStore = (client = api) =>
  create((set) => ({
    user: null,
    loading: false,
    initialized: false,
    error: null,
    sessionExpired: false,

    /**
     * Log in and store the returned user.
     *
     * @param {{ email: string, password: string }} credentials
     * @returns {Promise<object|null>}
     */
    login: async (credentials) => {
      set({ loading: true, error: null });

      try {
        const guestId = getStoredGuestId();
        const payload = guestId
          ? await client.post("/users/login", credentials, {
              headers: { "x-guest-id": guestId },
            })
          : await client.post("/users/login", credentials);

        const user = extractUser(payload);
        set({
          user,
          loading: false,
          initialized: true,
          sessionExpired: false,
        });
        return user;
      } catch (error) {
        set({ loading: false, error: error.message });
        throw error;
      }
    },

    /**
     * Register a new account and store the returned user.
     *
     * @param {{ name: string, email: string, password: string }} details
     * @returns {Promise<object|null>}
     */
    register: async (details) => {
      set({ loading: true, error: null });

      try {
        const payload = await client.post("/users/register", details);
        const user = extractUser(payload);
        set({
          user,
          loading: false,
          initialized: true,
          sessionExpired: false,
        });
        return user;
      } catch (error) {
        set({ loading: false, error: error.message });
        throw error;
      }
    },

    /**
     * Clear the server session and local user.
     *
     * @returns {Promise<void>}
     */
    logout: async () => {
      set({ loading: true, error: null });

      try {
        await client.post("/users/logout");
        set({ user: null, loading: false, sessionExpired: false });
      } catch (error) {
        // Keep the user: the server may still consider the session active.
        set({ loading: false, error: error.message });
        throw error;
      }
    },

    /**
     * Revoke every server refresh session and clear the local user.
     *
     * @returns {Promise<void>}
     */
    logoutAll: async () => {
      set({ loading: true, error: null });

      try {
        await client.post("/users/logout-all");
        set({ user: null, loading: false, sessionExpired: false });
      } catch (error) {
        // Keep the user: not every session may have been revoked.
        set({ loading: false, error: error.message });
        throw error;
      }
    },

    /**
     * Load the current session user.
     *
     * A `401` means "not logged in", not a failure, so it resolves to `null`.
     *
     * @returns {Promise<object|null>}
     */
    fetchProfile: async () => {
      set({ loading: true, error: null });

      try {
        const payload = await client.get("/users/profile");
        const user = extractUser(payload);
        set({
          user,
          loading: false,
          initialized: true,
          sessionExpired: false,
        });
        return user;
      } catch (error) {
        if (error?.status === 401) {
          set({
            user: null,
            loading: false,
            initialized: true,
            error: null,
          });
          return null;
        }

        set({ loading: false, error: error.message });
        throw error;
      }
    },

    clearError: () => set({ error: null }),
  }));

export const useAuthStore = createAuthStore();

/**
 * Clear the local user after the refresh session could not be renewed.
 *
 * Marking the store initialized stops the bootstrap call from running again;
 * the route guards see `user: null` and redirect to login.
 */
export const clearSession = () => {
  const state = useAuthStore.getState();

  useAuthStore.setState({
    user: null,
    loading: false,
    initialized: true,
    error: null,
    // Only explain the sign-out when a session actually existed.
    sessionExpired: Boolean(state.user) || state.sessionExpired,
  });
};

setSessionExpiredHandler(clearSession);

export default useAuthStore;
