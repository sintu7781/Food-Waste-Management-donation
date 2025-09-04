// src/server.ts
import http from "http";
import app from "./app";
import { connectDB, disconnectDB } from "./config/database";
import env from "./config/env";
import logger from "./utils/logger";

const server = http.createServer(app);

async function start() {
  await connectDB();

  server.listen(env.port, "0.0.0.0", () => {
    logger.info(`🚀 Server running at http://localhost:${env.port}`);
  });
}

async function shutdown() {
  logger.info("🛑 Shutting down server...");
  await disconnectDB();
  server.close(() => {
    logger.info("✅ Server closed");
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();
