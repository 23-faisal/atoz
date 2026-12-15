import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./tests/setup.js"],
    include: ["tests/**/*.test.js"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html", "lcov"],
      reportsDirectory: "coverage",
      include: ["src/**/*.js"],
      exclude: ["src/index.js"],
      thresholds: {
        lines: 70,
        functions: 70,
        statements: 70,
        branches: 70,
        "src/controllers/user.controller.js": {
          lines: 70,
          functions: 70,
          statements: 70,
          branches: 70,
        },
        "src/controllers/cart/**": {
          lines: 70,
          functions: 70,
          statements: 70,
          branches: 70,
        },
        "src/services/cart.service.js": {
          lines: 70,
          functions: 70,
          statements: 70,
          branches: 70,
        },
        "src/controllers/orders/**": {
          lines: 70,
          functions: 70,
          statements: 70,
          branches: 70,
        },
        "src/services/order.service.js": {
          lines: 70,
          functions: 70,
          statements: 70,
          branches: 70,
        },
        "src/controllers/products/**": {
          lines: 70,
          functions: 70,
          statements: 70,
          branches: 60,
        },
      },
    },
  },
});
