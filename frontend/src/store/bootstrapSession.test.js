import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { createAuthStore } from "@/store/authStore";
import { bootstrapSession } from "@/store/bootstrapSession";

const testUser = {
  _id: "user-1",
  name: "Test User",
  email: "test@example.com",
  role: "user",
};

const makeClient = () => ({ get: vi.fn(), post: vi.fn() });

describe("bootstrapSession", () => {
  it("hydrates the store from the profile endpoint", async () => {
    const client = makeClient();
    client.get.mockResolvedValue({ success: true, user: testUser });
    const store = createAuthStore(client);

    const user = await bootstrapSession(store);

    expect(client.get).toHaveBeenCalledWith("/users/profile");
    expect(user).toEqual(testUser);
    expect(store.getState()).toMatchObject({
      user: testUser,
      initialized: true,
      loading: false,
      error: null,
    });
  });

  it("resolves to null for a logged-out visitor", async () => {
    const client = makeClient();
    client.get.mockRejectedValue(
      new ApiError("Authentication required", { status: 401 })
    );
    const store = createAuthStore(client);

    const user = await bootstrapSession(store);

    expect(user).toBeNull();
    expect(store.getState()).toMatchObject({
      user: null,
      initialized: true,
      loading: false,
      error: null,
    });
  });

  it("does not throw when the profile request fails", async () => {
    const client = makeClient();
    client.get.mockRejectedValue(
      new ApiError("Internal Server Error", { status: 500 })
    );
    const store = createAuthStore(client);

    await expect(bootstrapSession(store)).resolves.toBeNull();
    expect(store.getState().error).toBe("Internal Server Error");
  });

  it("does not call the API again once the session is initialized", async () => {
    const client = makeClient();
    const store = createAuthStore(client);
    store.setState({ initialized: true, user: testUser });

    const user = await bootstrapSession(store);

    expect(user).toEqual(testUser);
    expect(client.get).not.toHaveBeenCalled();
  });

  it("does not start a second request while one is already loading", async () => {
    const client = makeClient();
    const store = createAuthStore(client);
    store.setState({ loading: true });

    const user = await bootstrapSession(store);

    expect(user).toBeNull();
    expect(client.get).not.toHaveBeenCalled();
  });
});
