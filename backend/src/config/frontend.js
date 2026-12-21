import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const defaultDistPath = path.resolve(currentDir, "../../../frontend/dist");

/**
 * Resolve the built frontend directory.
 *
 * Defaults to `<repo>/frontend/dist`; `FRONTEND_DIST_DIR` can override it for
 * custom monolith layouts or tests.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {string}
 */
export const resolveFrontendDistPath = (env = process.env) => {
  const configured =
    typeof env.FRONTEND_DIST_DIR === "string"
      ? env.FRONTEND_DIST_DIR.trim()
      : "";

  return configured ? path.resolve(configured) : defaultDistPath;
};

/**
 * Load the built frontend when the backend is serving the monolith in
 * production. Development keeps Vite's dev server separate, and tests keep
 * the API-only behavior.
 *
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ distPath: string, indexPath: string } | null}
 */
export const loadFrontendAssets = (env = process.env) => {
  const nodeEnv =
    typeof env.NODE_ENV === "string"
      ? env.NODE_ENV.trim().toLowerCase()
      : "";

  if (nodeEnv !== "production") {
    return null;
  }

  const distPath = resolveFrontendDistPath(env);
  const indexPath = path.join(distPath, "index.html");

  if (!fs.existsSync(indexPath)) {
    return null;
  }

  return { distPath, indexPath };
};
