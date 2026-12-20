import app from "./app.js";
import { validateJwtSecret } from "./config/authConfig.js";
import { validateCookieSameSite } from "./config/cookieConfig.js";
import { validateEmailConfig as assertEmailConfig } from "./config/email.js";
import connectMongoDB, { disconnectMongoDB } from "./config/connectDB.js";
import { loadSslCommerzConfig } from "./config/sslcommerz.js";
import { validateTrustProxy } from "./config/trustProxy.js";

export async function startServer({
  connect = connectMongoDB,
  serverApp = app,
  port = process.env.PORT || 3000,
  validateAuthConfig = () =>
    validateJwtSecret(process.env.JWT_SECRET, process.env.NODE_ENV),
  validateProxyConfig = () => validateTrustProxy(process.env.TRUST_PROXY),
  validateCookieConfig = () =>
    validateCookieSameSite(process.env.COOKIE_SAME_SITE),
  validatePaymentConfig = () => loadSslCommerzConfig(),
  validateEmailConfig = () => assertEmailConfig(process.env),
} = {}) {
  // Fail fast: reject missing/weak auth secrets, unsafe proxy or cookie
  // settings, incomplete payment credentials, and missing production email
  // settings before connecting or listening.
  validateAuthConfig();
  validateProxyConfig();
  validateCookieConfig();
  validatePaymentConfig();
  validateEmailConfig();

  await connect();

  return serverApp.listen(port, () => {
    console.log(`${process.env.NODE_ENV} server is running at port ${port}`);
  });
}

export const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10000;

const closeServer = (server, timeoutMs) =>
  new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);

      if (error) {
        reject(error);
      } else {
        resolve();
      }
    };

    const timer = setTimeout(() => {
      server.closeAllConnections?.();
      finish(
        new Error(`Timed out closing HTTP server after ${timeoutMs}ms`)
      );
    }, timeoutMs);

    server.close((error) => finish(error));
    server.closeIdleConnections?.();
  });

/**
 * Build an idempotent shutdown handler for the HTTP server and database.
 */
export const createShutdownHandler = ({
  server,
  disconnect = disconnectMongoDB,
  logger = console,
  exit = (code) => process.exit(code),
  timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
} = {}) => {
  let shuttingDown = false;

  return async (signal = "shutdown") => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    logger.log(`Received ${signal}; shutting down gracefully`);

    let failed = false;

    try {
      await closeServer(server, timeoutMs);
    } catch (error) {
      failed = true;
      logger.error(`Error closing HTTP server: ${error.message}`);
    }

    try {
      await disconnect();
    } catch (error) {
      failed = true;
      logger.error(`Error closing database connection: ${error.message}`);
    }

    if (failed) {
      exit(1);
      return;
    }

    logger.log("Graceful shutdown complete");
    exit(0);
  };
};

/**
 * Register SIGTERM/SIGINT handlers for graceful process shutdown.
 */
export const registerShutdownHandlers = ({
  server,
  disconnect = disconnectMongoDB,
  target = process,
  signals = ["SIGTERM", "SIGINT"],
  logger = console,
  exit = (code) => process.exit(code),
  timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
} = {}) => {
  const shutdown = createShutdownHandler({
    server,
    disconnect,
    logger,
    exit,
    timeoutMs,
  });
  const handlers = new Map();

  for (const signal of signals) {
    const handler = () => {
      void shutdown(signal);
    };
    handlers.set(signal, handler);
    target.on(signal, handler);
  }

  return {
    shutdown,
    dispose: () => {
      for (const [signal, handler] of handlers) {
        target.off(signal, handler);
      }
    },
  };
};
