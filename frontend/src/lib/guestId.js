export const GUEST_ID_STORAGE_KEY = "atoz:guest-id";

const defaultGenerateGuestId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `guest-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

/**
 * Read the persisted guest id, creating one on first visit.
 *
 * A stable id lets visitors keep a cart between page loads before signing in,
 * and lets the login request tell the backend which guest cart to merge.
 */
export const resolveGuestId = (
  storage,
  generateGuestId = defaultGenerateGuestId
) => {
  try {
    const stored = storage?.getItem(GUEST_ID_STORAGE_KEY);

    if (stored) {
      return stored;
    }

    const generated = generateGuestId();
    storage?.setItem(GUEST_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    // Storage can be unavailable in private browsing; the cart still works
    // for the current page session.
    return generateGuestId();
  }
};

/**
 * Return the stored guest id without creating one.
 *
 * Login only needs an existing cart to merge; visitors who never touched the
 * cart should not get an empty guest cart created just by signing in.
 */
export const getStoredGuestId = (
  storage = typeof localStorage !== "undefined" ? localStorage : null
) => {
  try {
    return storage?.getItem(GUEST_ID_STORAGE_KEY) || null;
  } catch {
    return null;
  }
};
