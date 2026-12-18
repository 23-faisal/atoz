import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import {
  createDeclaredIndexes,
  formatIndexError,
  MODELS,
  runCli,
} from "../scripts/create-indexes.js";
import Product from "../src/models/product.model.js";
import User from "../src/models/user.model.js";

const execFileAsync = promisify(execFile);
const scriptPath = fileURLToPath(
  new URL("../scripts/create-indexes.js", import.meta.url)
);

const silentLogger = () => ({ log: vi.fn(), error: vi.fn() });

describe("createDeclaredIndexes", () => {
  it("declares all application models", () => {
    expect(MODELS.map((model) => model.modelName)).toEqual([
      "AuditLog",
      "Cart",
      "Coupon",
      "Order",
      "Product",
      "Review",
      "User",
      "Wishlist",
    ]);
  });

  it("calls createIndexes for every model and logs a secret-free summary", async () => {
    const uri = "mongodb://db-user:super-secret@db.example.com/atoz";
    const models = [
      {
        modelName: "Alpha",
        createIndexes: vi.fn(async () => ["first_1", "second_1"]),
        syncIndexes: vi.fn(),
      },
      {
        modelName: "Beta",
        createIndexes: vi.fn(async () => undefined),
        schema: {
          indexes: () => [
            [{ first: 1 }],
            [{ second: 1 }],
            [{ third: 1 }],
          ],
        },
        syncIndexes: vi.fn(),
      },
    ];
    const connect = vi.fn(async () => {});
    const disconnect = vi.fn(async () => {});
    const logger = silentLogger();

    const results = await createDeclaredIndexes({
      models,
      connect,
      disconnect,
      logger,
      uri,
    });

    expect(results).toEqual([
      { model: "Alpha", indexes: 2 },
      { model: "Beta", indexes: 3 },
    ]);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    for (const model of models) {
      expect(model.createIndexes).toHaveBeenCalledTimes(1);
      expect(model.syncIndexes).not.toHaveBeenCalled();
    }

    const output = logger.log.mock.calls.flat().join("\n");
    expect(output).toContain(
      "Applying declared indexes for 2 models..."
    );
    expect(output).toContain("  Alpha: 2 indexes");
    expect(output).toContain("  Beta: 3 indexes");
    expect(output).toContain(
      "Index creation complete: 2 models, 5 indexes verified."
    );
    expect(output).not.toContain("super-secret");
    expect(output).not.toContain(uri);
  });

  it("handles a single model and models without a schema summary", async () => {
    const models = [
      {
        modelName: "Only",
        createIndexes: vi.fn(async () => undefined),
      },
    ];
    const logger = silentLogger();

    const results = await createDeclaredIndexes({
      models,
      connect: vi.fn(async () => {}),
      disconnect: vi.fn(async () => {}),
      logger,
    });

    expect(results).toEqual([{ model: "Only", indexes: 0 }]);
    const output = logger.log.mock.calls.flat().join("\n");
    expect(output).toContain("Applying declared indexes for 1 model...");
    expect(output).toContain("  Only: 0 indexes");
    expect(output).toContain(
      "Index creation complete: 1 model, 0 indexes verified."
    );
  });

  it("connects and disconnects when there are no models", async () => {
    const connect = vi.fn(async () => {});
    const disconnect = vi.fn(async () => {});
    const logger = silentLogger();

    const results = await createDeclaredIndexes({
      models: [],
      connect,
      disconnect,
      logger,
    });

    expect(results).toEqual([]);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    const output = logger.log.mock.calls.flat().join("\n");
    expect(output).toContain("Applying declared indexes for 0 models...");
    expect(output).toContain(
      "Index creation complete: 0 models, 0 indexes verified."
    );
  });

  it("redacts connection errors and still disconnects when connecting fails", async () => {
    const uri = "mongodb://db-user:super-secret@db.example.com/atoz";
    const model = { modelName: "Alpha", createIndexes: vi.fn() };
    const disconnect = vi.fn(async () => {});

    let failure;
    try {
      await createDeclaredIndexes({
        models: [model],
        connect: vi.fn(async () => {
          throw new Error(`connection failed for ${uri} using super-secret`);
        }),
        disconnect,
        logger: silentLogger(),
        uri,
      });
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(Error);
    expect(failure.message).toContain("MongoDB connection failed:");
    expect(failure.message).toContain("[redacted]");
    expect(failure.message).not.toContain("super-secret");
    expect(failure.message).not.toContain(uri);
    expect(model.createIndexes).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("stops on an index failure and still disconnects", async () => {
    const uri = "mongodb://db-user:super-secret@db.example.com/atoz";
    const models = [
      {
        modelName: "Good",
        createIndexes: vi.fn(async () => ["first_1"]),
      },
      {
        modelName: "Broken",
        createIndexes: vi.fn(async () => {
          throw new Error(`duplicate index for ${uri}`);
        }),
      },
      {
        modelName: "Later",
        createIndexes: vi.fn(async () => ["later_1"]),
      },
    ];
    const disconnect = vi.fn(async () => {});
    const logger = silentLogger();

    let failure;
    try {
      await createDeclaredIndexes({
        models,
        connect: vi.fn(async () => {}),
        disconnect,
        logger,
        uri,
      });
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(Error);
    expect(failure.message).toContain(
      "Failed to create indexes for Broken: duplicate index for [redacted]"
    );
    expect(failure.message).not.toContain("super-secret");
    expect(models[0].createIndexes).toHaveBeenCalledTimes(1);
    expect(models[1].createIndexes).toHaveBeenCalledTimes(1);
    expect(models[2].createIndexes).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(logger.log.mock.calls.flat().join("\n")).toContain(
      "  Good: 1 index"
    );
  });

  it("rejects when disconnecting fails after a successful run", async () => {
    await expect(
      createDeclaredIndexes({
        models: [],
        connect: vi.fn(async () => {}),
        disconnect: vi.fn(async () => {
          throw new Error("socket closed");
        }),
        logger: silentLogger(),
      })
    ).rejects.toThrow("Failed to disconnect from MongoDB: socket closed");
  });

  it("reports both the primary failure and a disconnect failure", async () => {
    await expect(
      createDeclaredIndexes({
        models: [],
        connect: vi.fn(async () => {
          throw new Error("connect boom");
        }),
        disconnect: vi.fn(async () => {
          throw new Error("disconnect boom");
        }),
        logger: silentLogger(),
      })
    ).rejects.toThrow(
      "MongoDB connection failed: connect boom; additionally failed to disconnect from MongoDB: disconnect boom"
    );
  });
});

describe("formatIndexError", () => {
  it("handles non-Error values and invalid URIs", () => {
    expect(formatIndexError("plain failure", { uri: "not a uri" })).toBe(
      "plain failure"
    );
  });

  it("redacts encoded credentials from error messages", () => {
    const uri = "mongodb://admin:p%40ssword@db.example.com/atoz";
    expect(
      formatIndexError(`failed ${uri} with p@ssword and p%40ssword`, { uri })
    ).toBe("failed [redacted] with [redacted] and [redacted]");
  });
});

describe("runCli", () => {
  it("returns zero on success and logs failures with redaction", async () => {
    const successLogger = silentLogger();
    const code = await runCli({
      models: [],
      connect: vi.fn(async () => {}),
      disconnect: vi.fn(async () => {}),
      logger: successLogger,
    });
    expect(code).toBe(0);
    expect(successLogger.log).toHaveBeenCalled();

    const uri = "mongodb://admin:super-secret@db.example.com/atoz";
    const failureLogger = silentLogger();
    const failureCode = await runCli({
      models: [],
      connect: vi.fn(async () => {
        throw new Error(`could not connect to ${uri}`);
      }),
      disconnect: vi.fn(async () => {}),
      logger: failureLogger,
      uri,
    });
    expect(failureCode).toBe(1);
    expect(failureLogger.error).toHaveBeenCalledTimes(1);
    const message = failureLogger.error.mock.calls[0][0];
    expect(message).toContain("Database index creation failed:");
    expect(message).toContain("MongoDB connection failed:");
    expect(message).not.toContain("super-secret");
    expect(message).not.toContain(uri);
  });

  it("uses the console logger by default", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      const code = await runCli({
        models: [],
        connect: async () => {},
        disconnect: async () => {},
      });
      expect(code).toBe(0);
      expect(log).toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });
});

describe("create-indexes CLI", () => {
  const mongoVersion = process.env.MONGOMS_VERSION || "8.2.6";
  const cachedBinary = path.join(
    os.homedir(),
    ".cache",
    "mongodb-binaries",
    `mongod-x64-ubuntu-${mongoVersion}`
  );
  let mongo;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create({
      binary: existsSync(cachedBinary)
        ? { systemBinary: cachedBinary }
        : { version: mongoVersion },
    });
  }, 120000);

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    await mongo.stop();
  }, 60000);

  it("connects with MONGO_URI and creates declared indexes", async () => {
    const uri = mongo.getUri();
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [scriptPath],
      {
        env: { ...process.env, MONGO_URI: uri },
        timeout: 30000,
      }
    );

    expect(stdout).toContain("MongoDB connected successfully");
    expect(stdout).toContain("Index creation complete: 8 models");
    expect(stdout).toContain("AuditLog: 2 indexes");
    expect(stdout).not.toContain(uri);
    expect(stderr).toBe("");

    await mongoose.connect(uri);
    try {
      const userIndexes = await User.collection.indexes();
      expect(
        userIndexes.find((index) => index.key?.email === 1)
      ).toMatchObject({ unique: true });

      const productIndexes = await Product.collection.indexes();
      expect(
        productIndexes.some(
          (index) =>
            index.key?.isPublished === 1 && index.key?.price === 1
        )
      ).toBe(true);
    } finally {
      await mongoose.disconnect();
    }
  }, 60000);

  it("exits non-zero without leaking credentials on connection failure", async () => {
    const uri =
      "mongodb://admin:super-secret@127.0.0.1:1/atoz?serverSelectionTimeoutMS=300&connectTimeoutMS=300";
    const outcome = await execFileAsync(process.execPath, [scriptPath], {
      env: { ...process.env, MONGO_URI: uri },
      timeout: 30000,
    }).then(
      () => null,
      (error) => error
    );

    expect(outcome).toBeTruthy();
    expect(outcome.code).toBe(1);
    expect(outcome.stderr).toContain("Database index creation failed:");
    expect(outcome.stderr).toContain("MongoDB connection failed:");
    expect(outcome.stderr).not.toContain("super-secret");
    expect(outcome.stderr).not.toContain(uri);
  }, 60000);
});
