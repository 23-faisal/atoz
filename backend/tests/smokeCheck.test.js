import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";

import {
  checkHealth,
  DEFAULT_API_URL,
  healthUrl,
  resolveApiUrl,
} from "../scripts/smoke-check.js";

const execFileAsync = promisify(execFile);
const scriptPath = fileURLToPath(
  new URL("../scripts/smoke-check.js", import.meta.url)
);

const servers = [];

const startServer = (handler) =>
  new Promise((resolve) => {
    const server = createServer(handler);
    servers.push(server);
    server.listen(0, "127.0.0.1", () => {
      resolve(`http://127.0.0.1:${server.address().port}`);
    });
  });

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise((resolve) => {
          server.close(resolve);
          server.closeAllConnections?.();
        })
    )
  );
});

describe("smoke-check helpers", () => {
  it("builds the health URL from the API base", () => {
    expect(healthUrl("http://localhost:3000/api")).toBe(
      "http://localhost:3000/api/health"
    );
    expect(healthUrl("http://localhost:3000/api/")).toBe(
      "http://localhost:3000/api/health"
    );
    expect(healthUrl()).toBe(`${DEFAULT_API_URL}/health`);
  });

  it("rejects missing or non-HTTP API URLs", () => {
    expect(() => healthUrl("")).toThrow("Invalid SMOKE_API_URL");
    expect(() => healthUrl("not a url")).toThrow("Invalid SMOKE_API_URL");
    expect(() => healthUrl("ftp://example.com/api")).toThrow(
      "must use http or https"
    );
  });

  it("resolves SMOKE_API_URL first and falls back to BACKEND_HOSTNAME", () => {
    expect(
      resolveApiUrl({
        SMOKE_API_URL: "https://api.example.com/api/",
        BACKEND_HOSTNAME: "ignored.onrender.com",
      })
    ).toBe("https://api.example.com/api");
    expect(
      resolveApiUrl({ BACKEND_HOSTNAME: "atoz-api.onrender.com" })
    ).toBe("https://atoz-api.onrender.com/api");
    expect(
      resolveApiUrl({ BACKEND_HOSTNAME: "https://atoz-api.onrender.com/" })
    ).toBe("https://atoz-api.onrender.com/api");
    expect(resolveApiUrl({})).toBe(DEFAULT_API_URL);
  });

  it("rejects malformed BACKEND_HOSTNAME values", () => {
    expect(() =>
      resolveApiUrl({ BACKEND_HOSTNAME: "bad host" })
    ).toThrow("Invalid BACKEND_HOSTNAME");
    expect(() =>
      resolveApiUrl({ BACKEND_HOSTNAME: "https://atoz-api.onrender.com/path" })
    ).toThrow("Invalid BACKEND_HOSTNAME");
  });
});

describe("checkHealth", () => {
  it("passes for a healthy API", async () => {
    const baseUrl = await startServer((req, res) => {
      expect(req.url).toBe("/api/health");
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          success: true,
          message: "Service healthy",
          status: "ok",
          database: "connected",
        })
      );
    });

    const result = await checkHealth({ apiUrl: `${baseUrl}/api/` });

    expect(result.status).toBe(200);
    expect(result.url).toBe(`${baseUrl}/api/health`);
    expect(result.body.status).toBe("ok");
  });

  it("fails on a non-200 health response", async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "degraded", database: "disconnected" }));
    });

    await expect(checkHealth({ apiUrl: `${baseUrl}/api` })).rejects.toThrow(
      "returned HTTP 503 (expected 200)"
    );
  });

  it("fails on malformed JSON and unexpected payloads", async () => {
    const invalidJsonUrl = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end("not-json");
    });
    await expect(
      checkHealth({ apiUrl: `${invalidJsonUrl}/api` })
    ).rejects.toThrow("did not return valid JSON");

    const wrongPayloadUrl = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "degraded", database: "disconnected" }));
    });
    await expect(
      checkHealth({ apiUrl: `${wrongPayloadUrl}/api` })
    ).rejects.toThrow("unexpected health payload");
  });

  it("reports network errors and timeouts", async () => {
    await expect(
      checkHealth({
        apiUrl: "http://127.0.0.1:1/api",
        fetchImpl: async () => {
          throw new Error("connect ECONNREFUSED");
        },
      })
    ).rejects.toThrow("could not reach");

    const hangingFetch = (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });

    await expect(
      checkHealth({
        apiUrl: "http://localhost:3000/api",
        fetchImpl: hangingFetch,
        timeoutMs: 10,
      })
    ).rejects.toThrow("Smoke check timed out after 10ms");
  });
});

describe("smoke-check CLI", () => {
  it("prints a success line and exits zero when healthy", async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", database: "connected" }));
    });

    const { stdout } = await execFileAsync(process.execPath, [scriptPath], {
      env: { ...process.env, SMOKE_API_URL: `${baseUrl}/api` },
    });

    expect(stdout).toContain("Smoke check passed");
    expect(stdout).toContain(`${baseUrl}/api/health`);
  });

  it("exits non-zero with a clear message when unhealthy", async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "degraded", database: "disconnected" }));
    });

    await expect(
      execFileAsync(process.execPath, [scriptPath], {
        env: { ...process.env, SMOKE_API_URL: `${baseUrl}/api` },
      })
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("returned HTTP 503"),
    });
  });
});
