import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  buildUrl,
  getBaseUrl,
  getTimeoutMs,
  request,
  setSessionExpiredHandler,
} from "@/lib/api";

const createResponse = ({
  body = null,
  status = 200,
  contentType = "application/json",
} = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: {
    get: (name) =>
      name.toLowerCase() === "content-type" ? contentType : null,
  },
  json: async () => body,
  text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
});

let fetchMock;

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://api.test/api");
  setSessionExpiredHandler(() => {});
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getBaseUrl", () => {
  it("uses VITE_API_URL and strips a trailing slash", () => {
    vi.stubEnv("VITE_API_URL", "http://api.test/api/");

    expect(getBaseUrl()).toBe("http://api.test/api");
  });
});

describe("buildUrl", () => {
  it("joins the base URL and path", () => {
    expect(buildUrl("/products")).toBe("http://api.test/api/products");
  });

  it("adds a leading slash when the path omits one", () => {
    expect(buildUrl("products")).toBe("http://api.test/api/products");
  });

  it("serializes query params, repeating arrays and dropping empties", () => {
    const url = buildUrl("/products", {
      category: "Men",
      sizes: ["S", "M"],
      page: 2,
      empty: "",
      missing: undefined,
      none: null,
    });

    expect(url).toBe(
      "http://api.test/api/products?category=Men&sizes=S&sizes=M&page=2"
    );
  });
});

describe("request", () => {
  it("returns the parsed JSON body on success", async () => {
    fetchMock.mockResolvedValue(
      createResponse({ body: { success: true, products: [] } })
    );

    const result = await request("/products/all-products");

    expect(result).toEqual({ success: true, products: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/products/all-products");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("include");
    expect(init.headers.Accept).toBe("application/json");
  });

  it("sends a JSON body for POST requests", async () => {
    fetchMock.mockResolvedValue(
      createResponse({ body: { success: true }, status: 201 })
    );

    await request("/users/login", {
      method: "POST",
      body: { email: "user@example.com", password: "secret123" },
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(
      JSON.stringify({ email: "user@example.com", password: "secret123" })
    );
  });

  it("does not force a Content-Type for FormData bodies", async () => {
    fetchMock.mockResolvedValue(createResponse({ body: { success: true } }));

    const formData = new FormData();
    formData.append("file", "contents");

    await request("/products/images", { method: "POST", body: formData });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBe(formData);
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("returns null for 204 responses", async () => {
    fetchMock.mockResolvedValue(createResponse({ status: 204 }));

    await expect(request("/users/logout", { method: "POST" })).resolves.toBeNull();
  });

  it("throws a typed ApiError for non-2xx responses", async () => {
    fetchMock.mockResolvedValue(
      createResponse({
        status: 400,
        body: {
          success: false,
          message: "Validation failed",
          details: [{ field: "email", message: "Invalid email" }],
        },
      })
    );

    const error = await request("/users/register", {
      method: "POST",
      body: {},
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(400);
    expect(error.message).toBe("Validation failed");
    expect(error.details).toEqual([
      { field: "email", message: "Invalid email" },
    ]);
  });

  it("falls back to a status-based message when the body has none", async () => {
    fetchMock.mockResolvedValue(createResponse({ status: 500, body: null }));

    const error = await request("/products").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
    expect(error.message).toBe("Request failed with status 500");
  });

  it("wraps network failures in an ApiError with status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await request("/products").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toBe("Network request failed");
    expect(error.cause).toBeInstanceOf(TypeError);
  });

  it("rethrows abort errors untouched", async () => {
    const abortError = new DOMException("Aborted", "AbortError");
    fetchMock.mockRejectedValue(abortError);

    const error = await request("/products").catch((caught) => caught);

    expect(error).toBe(abortError);
    expect(error).not.toBeInstanceOf(ApiError);
  });
});

describe("session renewal", () => {
  it("refreshes an expired session once and retries the request", async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          status: 401,
          body: { message: "Invalid or expired token" },
        })
      )
      .mockResolvedValueOnce(
        createResponse({
          body: { success: true, message: "Session refreshed successfully" },
        })
      )
      .mockResolvedValueOnce(
        createResponse({ body: { success: true, cart: { products: [] } } })
      );

    const result = await request("/cart");

    expect(result.cart).toEqual({ products: [] });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [refreshUrl, refreshInit] = fetchMock.mock.calls[1];
    expect(refreshUrl).toBe("http://api.test/api/users/refresh");
    expect(refreshInit.method).toBe("POST");
    expect(fetchMock.mock.calls[2][0]).toBe("http://api.test/api/cart");
  });

  it("clears the session and rethrows when renewal fails", async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);

    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          status: 401,
          body: { message: "Invalid or expired token" },
        })
      )
      .mockResolvedValueOnce(
        createResponse({
          status: 401,
          body: { message: "Invalid or expired refresh token" },
        })
      );

    const error = await request("/wishlist").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(error.message).toBe("Invalid or expired token");
    expect(sessionExpired).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not refresh the auth endpoints' own 401s", async () => {
    for (const path of [
      "/users/login",
      "/users/register",
      "/users/refresh",
      "/users/logout",
    ]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(
        createResponse({ status: 401, body: { message: "Nope" } })
      );

      const error = await request(path, { method: "POST", body: {} }).catch(
        (caught) => caught
      );

      expect(error.status).toBe(401);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it("shares one refresh request across concurrent 401s", async () => {
    let refreshCalls = 0;
    const attempts = new Map();

    fetchMock.mockImplementation(async (url) => {
      if (url.endsWith("/users/refresh")) {
        refreshCalls += 1;
        return createResponse({ body: { success: true } });
      }

      const count = (attempts.get(url) || 0) + 1;
      attempts.set(url, count);

      return count === 1
        ? createResponse({
            status: 401,
            body: { message: "Invalid or expired token" },
          })
        : createResponse({ body: { success: true, url } });
    });

    const [cart, orders] = await Promise.all([
      request("/cart"),
      request("/orders"),
    ]);

    expect(refreshCalls).toBe(1);
    expect(cart.url).toContain("/cart");
    expect(orders.url).toContain("/orders");
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("does not loop when the retried request still returns 401", async () => {
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);

    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          status: 401,
          body: { message: "Invalid or expired token" },
        })
      )
      .mockResolvedValueOnce(createResponse({ body: { success: true } }))
      .mockResolvedValueOnce(
        createResponse({
          status: 401,
          body: { message: "Unauthorized" },
        })
      );

    const error = await request("/wishlist").catch((caught) => caught);

    expect(error.status).toBe(401);
    expect(error.message).toBe("Unauthorized");
    expect(sessionExpired).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("request timeouts", () => {
  it("aborts a stalled request and reports a timeout", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        })
    );

    const pending = request("/products", { timeoutMs: 100 }).catch(
      (caught) => caught
    );
    await vi.advanceTimersByTimeAsync(100);

    const error = await pending;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toBe("Request timed out");
  });

  it("lets a caller abort win over the timeout", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        })
    );

    const controller = new AbortController();
    const pending = request("/products", {
      signal: controller.signal,
      timeoutMs: 1000,
    }).catch((caught) => caught);

    controller.abort();
    const error = await pending;

    expect(error).not.toBeInstanceOf(ApiError);
    expect(error.name).toBe("AbortError");

    // The timeout was cleared when the caller's abort settled the request.
    await vi.advanceTimersByTimeAsync(2000);
  });

  it("clears the timeout after a successful response", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue(createResponse({ body: { success: true } }));

    await expect(request("/products", { timeoutMs: 100 })).resolves.toEqual({
      success: true,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reads VITE_API_TIMEOUT_MS for the default timeout", () => {
    vi.stubEnv("VITE_API_TIMEOUT_MS", "250");

    expect(getTimeoutMs()).toBe(250);
  });

  it("bounds the refresh request with the same timeout", async () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_API_TIMEOUT_MS", "100");
    const sessionExpired = vi.fn();
    setSessionExpiredHandler(sessionExpired);

    fetchMock.mockImplementation((url, init) => {
      if (url.endsWith("/users/refresh")) {
        return new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        });
      }

      return Promise.resolve(
        createResponse({
          status: 401,
          body: { message: "Invalid or expired token" },
        })
      );
    });

    const pending = request("/wishlist").catch((caught) => caught);
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(100);

    const error = await pending;

    expect(error.status).toBe(401);
    expect(error.message).toBe("Invalid or expired token");
    expect(sessionExpired).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
