import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { GUEST_ID_STORAGE_KEY } from "@/lib/guestId";
import {
  clearSession,
  createAuthStore,
  useAuthStore,
} from "@/store/authStore";

const testUser = {
  _id: "user-1",
  name: "Test User",
  email: "test@example.com",
  role: "user",
};

const makeClient = () => ({ get: vi.fn(), post: vi.fn() });

let client;
let store;

beforeEach(() => {
  window.localStorage.removeItem(GUEST_ID_STORAGE_KEY);
  client = makeClient();
  store = createAuthStore(client);
});

describe("login", () => {
  it("posts credentials and stores the returned user", async () => {
    client.post.mockResolvedValue({ success: true, user: testUser });

    const result = await store.getState().login({
      email: "test@example.com",
      password: "secret123",
    });

    expect(client.post).toHaveBeenCalledWith("/users/login", {
      email: "test@example.com",
      password: "secret123",
    });
    expect(result).toEqual(testUser);
    expect(store.getState()).toMatchObject({
      user: testUser,
      loading: false,
      initialized: true,
      error: null,
    });
  });

  it("shows loading while the request is in flight", async () => {
    let resolveRequest;
    client.post.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      })
    );

    const pending = store.getState().login({
      email: "test@example.com",
      password: "secret123",
    });

    expect(store.getState().loading).toBe(true);

    resolveRequest({ success: true, user: testUser });
    await pending;

    expect(store.getState().loading).toBe(false);
  });

  it("stores the error message and rethrows on failure", async () => {
    const failure = new ApiError("Invalid email or password", { status: 401 });
    client.post.mockRejectedValue(failure);

    await expect(
      store.getState().login({ email: "test@example.com", password: "nope" })
    ).rejects.toThrow("Invalid email or password");

    expect(store.getState()).toMatchObject({
      user: null,
      loading: false,
      error: "Invalid email or password",
    });
  });

  it("sends the stored guest cart id so the backend can merge it", async () => {
    window.localStorage.setItem(GUEST_ID_STORAGE_KEY, "guest-42");
    client.post.mockResolvedValue({ success: true, user: testUser });

    await store.getState().login({
      email: "test@example.com",
      password: "secret123",
    });

    expect(client.post).toHaveBeenCalledWith(
      "/users/login",
      { email: "test@example.com", password: "secret123" },
      { headers: { "x-guest-id": "guest-42" } }
    );
  });
});

describe("register", () => {
  it("posts details and stores the returned user", async () => {
    client.post.mockResolvedValue({ success: true, user: testUser });

    const result = await store.getState().register({
      name: "Test User",
      email: "test@example.com",
      password: "secret123",
    });

    expect(client.post).toHaveBeenCalledWith("/users/register", {
      name: "Test User",
      email: "test@example.com",
      password: "secret123",
    });
    expect(result).toEqual(testUser);
    expect(store.getState().user).toEqual(testUser);
  });

  it("stores the error message and rethrows on failure", async () => {
    client.post.mockRejectedValue(
      new ApiError("User already exists", { status: 400 })
    );

    await expect(
      store.getState().register({
        name: "Test User",
        email: "test@example.com",
        password: "secret123",
      })
    ).rejects.toThrow("User already exists");

    expect(store.getState().error).toBe("User already exists");
  });
});

describe("logout", () => {
  it("clears the local user after the server call succeeds", async () => {
    store.setState({ user: testUser });
    client.post.mockResolvedValue({ success: true });

    await store.getState().logout();

    expect(client.post).toHaveBeenCalledWith("/users/logout");
    expect(store.getState()).toMatchObject({ user: null, loading: false });
  });

  it("keeps the user when the server call fails", async () => {
    store.setState({ user: testUser });
    client.post.mockRejectedValue(
      new ApiError("Network request failed", { status: 0 })
    );

    await expect(store.getState().logout()).rejects.toThrow(
      "Network request failed"
    );

    expect(store.getState().user).toEqual(testUser);
    expect(store.getState().error).toBe("Network request failed");
  });
});

describe("logoutAll", () => {
  it("clears the local user after revoking all sessions", async () => {
    store.setState({ user: testUser, sessionExpired: true });
    client.post.mockResolvedValue({ success: true });

    await store.getState().logoutAll();

    expect(client.post).toHaveBeenCalledWith("/users/logout-all");
    expect(store.getState()).toMatchObject({
      user: null,
      loading: false,
      sessionExpired: false,
    });
  });

  it("keeps the user when revoking all sessions fails", async () => {
    store.setState({ user: testUser });
    client.post.mockRejectedValue(
      new ApiError("Network request failed", { status: 0 })
    );

    await expect(store.getState().logoutAll()).rejects.toThrow(
      "Network request failed"
    );

    expect(store.getState().user).toEqual(testUser);
    expect(store.getState().error).toBe("Network request failed");
  });
});

describe("fetchProfile", () => {
  it("hydrates the user from the profile endpoint", async () => {
    client.get.mockResolvedValue({ success: true, user: testUser });

    const result = await store.getState().fetchProfile();

    expect(client.get).toHaveBeenCalledWith("/users/profile");
    expect(result).toEqual(testUser);
    expect(store.getState()).toMatchObject({
      user: testUser,
      initialized: true,
      loading: false,
    });
  });

  it("treats 401 as a logged-out session without an error", async () => {
    client.get.mockRejectedValue(
      new ApiError("Authentication required", { status: 401 })
    );

    const result = await store.getState().fetchProfile();

    expect(result).toBeNull();
    expect(store.getState()).toMatchObject({
      user: null,
      initialized: true,
      loading: false,
      error: null,
    });
  });

  it("rethrows unexpected failures", async () => {
    client.get.mockRejectedValue(
      new ApiError("Internal Server Error", { status: 500 })
    );

    await expect(store.getState().fetchProfile()).rejects.toThrow(
      "Internal Server Error"
    );

    expect(store.getState()).toMatchObject({
      initialized: false,
      error: "Internal Server Error",
    });
  });
});

describe("clearError", () => {
  it("resets the error state", () => {
    store.setState({ error: "Something went wrong" });

    store.getState().clearError();

    expect(store.getState().error).toBeNull();
  });
});

describe("session expiry", () => {
  it("clears the singleton user when a session cannot be renewed", () => {
    useAuthStore.setState({
      user: testUser,
      loading: true,
      initialized: true,
      error: "stale",
    });

    clearSession();

    expect(useAuthStore.getState()).toMatchObject({
      user: null,
      loading: false,
      initialized: true,
      error: null,
      sessionExpired: true,
    });
  });

  it("stays quiet when there was no signed-in user", () => {
    useAuthStore.setState({
      user: null,
      loading: false,
      initialized: true,
      error: null,
      sessionExpired: false,
    });

    clearSession();

    expect(useAuthStore.getState().sessionExpired).toBe(false);
  });

  it("clears the notice after a successful login", async () => {
    client.post.mockResolvedValue({ success: true, user: testUser });
    store.setState({ sessionExpired: true });

    await store.getState().login({
      email: "test@example.com",
      password: "secret123",
    });

    expect(store.getState().sessionExpired).toBe(false);
  });
});
