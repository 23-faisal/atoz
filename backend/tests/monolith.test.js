import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  FRONTEND_DIST_DIR: process.env.FRONTEND_DIST_DIR,
  RENDER_EXTERNAL_URL: process.env.RENDER_EXTERNAL_URL,
  CLIENT_URL: process.env.CLIENT_URL,
  LOG_REQUESTS: process.env.LOG_REQUESTS,
};

let tempDir;
let app;

beforeAll(async () => {
  tempDir = mkdtempSync(path.join(os.tmpdir(), "atoz-frontend-"));
  mkdirSync(path.join(tempDir, "assets"));
  writeFileSync(
    path.join(tempDir, "index.html"),
    '<!doctype html><html><body><div id="root"></div><script src="/theme.js"></script></body></html>'
  );
  writeFileSync(
    path.join(tempDir, "assets", "app-abc123.js"),
    "console.log('app');"
  );
  writeFileSync(path.join(tempDir, "theme.js"), "console.log('theme');");

  process.env.NODE_ENV = "production";
  process.env.FRONTEND_DIST_DIR = tempDir;
  process.env.RENDER_EXTERNAL_URL = "https://atoz.onrender.com";
  process.env.LOG_REQUESTS = "false";
  delete process.env.CLIENT_URL;

  vi.resetModules();
  ({ default: app } = await import("../src/app.js"));
});

afterAll(() => {
  Object.entries(originalEnv).forEach(([key, value]) => {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  });

  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

describe("monolith frontend serving", () => {
  it("serves the SPA entry point at the root", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/text\/html/);
    expect(response.headers["cache-control"]).toBe("no-cache");
    expect(response.text).toContain('<div id="root"></div>');
    expect(response.headers["content-security-policy"]).toContain(
      "img-src 'self' data: https:"
    );
  });

  it("serves the SPA entry point for client-side routes", async () => {
    const response = await request(app).get("/product/abc123");

    expect(response.status).toBe(200);
    expect(response.text).toContain('<div id="root"></div>');
  });

  it("serves hashed assets with immutable caching", async () => {
    const response = await request(app).get("/assets/app-abc123.js");

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toContain("immutable");
    expect(response.headers["cache-control"]).toContain("max-age=31536000");
    expect(response.text).toBe("console.log('app');");
  });

  it("serves public files such as the theme prepaint script", async () => {
    const response = await request(app).get("/theme.js");

    expect(response.status).toBe(200);
    expect(response.text).toBe("console.log('theme');");
  });

  it("keeps unknown API routes as JSON 404 responses", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Not Found");
  });

  it("returns a 404 for missing assets instead of the SPA HTML", async () => {
    const response = await request(app).get("/assets/missing.js");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Not Found");
  });

  it("uses RENDER_EXTERNAL_URL as an allowed origin when CLIENT_URL is unset", async () => {
    const allowed = await request(app)
      .get("/")
      .set("Origin", "https://atoz.onrender.com");
    const blocked = await request(app)
      .get("/")
      .set("Origin", "https://evil.example");

    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "https://atoz.onrender.com"
    );
    expect(blocked.status).toBe(403);
  });
});
