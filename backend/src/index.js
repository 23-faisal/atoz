import "dotenv/config";
import { registerShutdownHandlers, startServer } from "./server.js";

startServer()
  .then((server) => {
    registerShutdownHandlers({ server });
  })
  .catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
