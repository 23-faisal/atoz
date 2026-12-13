import { useAuthStore } from "./authStore.js";

/**
 * Restore the session once when the app starts.
 *
 * The auth cookie is `httpOnly`, so the browser cannot read it. A single call
 * to `/users/profile` tells us whether the visitor is logged in.
 *
 * Startup must not crash the app, so failures are swallowed after the store has
 * recorded them. A `401` is already handled inside `fetchProfile` and resolves
 * to `null`.
 *
 * @param {typeof useAuthStore} [store]
 * @returns {Promise<object|null>} The hydrated user, or `null`.
 */
export const bootstrapSession = async (store = useAuthStore) => {
  const { initialized, loading, user, fetchProfile } = store.getState();

  // Do not duplicate the request on a StrictMode re-render or a second call.
  if (initialized || loading) {
    return user ?? null;
  }

  try {
    return await fetchProfile();
  } catch {
    // `fetchProfile` already stored the error message for the UI.
    return null;
  }
};

export default bootstrapSession;
