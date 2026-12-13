import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  buildUrl,
  getBaseUrl,
  request,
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
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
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
