import path from "node:path";
import { pathToFileURL } from "node:url";

import connectMongoDB, { disconnectMongoDB } from "../src/config/connectDB.js";
import AuditLog from "../src/models/auditLog.model.js";
import Cart from "../src/models/cart.model.js";
import Coupon from "../src/models/coupon.model.js";
import Order from "../src/models/order.model.js";
import Product from "../src/models/product.model.js";
import Review from "../src/models/review.model.js";
import User from "../src/models/user.model.js";
import Wishlist from "../src/models/wishlist.model.js";

export const MODELS = [
  AuditLog,
  Cart,
  Coupon,
  Order,
  Product,
  Review,
  User,
  Wishlist,
];

const redactSecrets = (message, uri) => {
  if (typeof uri !== "string" || !uri.trim()) {
    return message;
  }

  const secrets = new Set([uri.trim()]);
  try {
    const parsed = new URL(uri.trim());
    if (parsed.username) {
      secrets.add(parsed.username);
      secrets.add(decodeURIComponent(parsed.username));
    }
    if (parsed.password) {
      secrets.add(parsed.password);
      secrets.add(decodeURIComponent(parsed.password));
    }
  } catch {
    // Invalid URIs are still redacted as a whole below.
  }

  let redacted = message;
  for (const secret of secrets) {
    if (secret) {
      redacted = redacted.split(secret).join("[redacted]");
    }
  }
  return redacted;
};

export const formatIndexError = (
  error,
  { uri = process.env.MONGO_URI } = {}
) => {
  const raw =
    typeof error?.message === "string" && error.message.trim()
      ? error.message.trim()
      : String(error);
  return redactSecrets(raw, uri);
};

const getIndexCount = (model, created) => {
  if (Array.isArray(created)) {
    return created.length;
  }

  const declared = model?.schema?.indexes?.();
  return Array.isArray(declared) ? declared.length : 0;
};

/**
 * Connect and apply every model's declared MongoDB indexes using
 * `createIndexes()` only (never `syncIndexes()`, which can drop indexes).
 *
 * @param {object} [options]
 * @param {Array} [options.models] Models whose indexes should be created
 * @param {Function} [options.connect] Connection function
 * @param {Function} [options.disconnect] Disconnect function
 * @param {object} [options.logger] Console-like logger
 * @param {string} [options.uri] MongoDB URI, used only to redact secrets
 * @returns {Promise<Array<{ model: string, indexes: number }>>}
 */
export const createDeclaredIndexes = async ({
  models = MODELS,
  connect = connectMongoDB,
  disconnect = disconnectMongoDB,
  logger = console,
  uri = process.env.MONGO_URI,
} = {}) => {
  const results = [];
  let failure = null;
  let disconnectFailure = null;

  try {
    try {
      await connect();
    } catch (error) {
      throw new Error(
        `MongoDB connection failed: ${formatIndexError(error, { uri })}`,
        { cause: error }
      );
    }

    logger.log(
      `Applying declared indexes for ${models.length} ${
        models.length === 1 ? "model" : "models"
      }...`
    );

    for (const model of models) {
      const modelName =
        typeof model?.modelName === "string" && model.modelName
          ? model.modelName
          : "UnknownModel";

      let created;
      try {
        created = await model.createIndexes();
      } catch (error) {
        throw new Error(
          `Failed to create indexes for ${modelName}: ${formatIndexError(
            error,
            { uri }
          )}`,
          { cause: error }
        );
      }

      const indexes = getIndexCount(model, created);
      results.push({ model: modelName, indexes });
      logger.log(
        `  ${modelName}: ${indexes} ${indexes === 1 ? "index" : "indexes"}`
      );
    }

    const total = results.reduce((sum, entry) => sum + entry.indexes, 0);
    logger.log(
      `Index creation complete: ${results.length} ${
        results.length === 1 ? "model" : "models"
      }, ${total} ${total === 1 ? "index" : "indexes"} verified.`
    );
  } catch (error) {
    failure = error;
  } finally {
    try {
      await disconnect();
    } catch (error) {
      disconnectFailure = error;
    }
  }

  if (failure) {
    if (disconnectFailure) {
      throw new Error(
        `${failure.message}; additionally failed to disconnect from MongoDB: ${formatIndexError(
          disconnectFailure,
          { uri }
        )}`,
        { cause: failure }
      );
    }
    throw failure;
  }

  if (disconnectFailure) {
    throw new Error(
      `Failed to disconnect from MongoDB: ${formatIndexError(
        disconnectFailure,
        { uri }
      )}`,
      { cause: disconnectFailure }
    );
  }

  return results;
};

export const runCli = async (deps = {}) => {
  const logger = deps.logger || console;

  try {
    await createDeclaredIndexes({ ...deps, logger });
    return 0;
  } catch (error) {
    logger.error(
      `Database index creation failed: ${formatIndexError(error, {
        uri: deps.uri,
      })}`
    );
    return 1;
  }
};

const isMain =
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  runCli().then((exitCode) => {
    process.exitCode = exitCode;
  });
}
