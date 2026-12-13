import "dotenv/config";
import { startServer } from "./server.js";

startServer().catch((error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});
