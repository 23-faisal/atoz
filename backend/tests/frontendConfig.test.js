import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  loadFrontendAssets,
  resolveFrontendDistPath,
} from "../src/config/frontend.js";

describe("frontend asset configuration", () => {
  it("defaults to the repository frontend/dist directory", () => {
    const distPath = resolveFrontendDistPath({});

    expect(distPath.endsWith(path.join("frontend", "dist"))).toBe(true);
  });

  it("honors FRONTEND_DIST_DIR when provided", () => {
    expect(
      resolveFrontendDistPath({ FRONTEND_DIST_DIR: "/tmp/custom-dist" })
    ).toBe(path.resolve("/tmp/custom-dist"));
  });

  it("does not serve frontend assets outside production", () => {
    expect(loadFrontendAssets({ NODE_ENV: "test" })).toBeNull();
    expect(loadFrontendAssets({ NODE_ENV: "development" })).toBeNull();
  });

  it("returns null in production when the build is missing", () => {
    expect(
      loadFrontendAssets({
        NODE_ENV: "production",
        FRONTEND_DIST_DIR: "/tmp/atoz-missing-frontend-build",
      })
    ).toBeNull();
  });
});
