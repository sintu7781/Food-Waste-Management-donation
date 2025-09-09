import http from "http";
import app from "./app";
import { connectDB, disconnectDB } from "./config/database";
import env from "./config/env";
import logger from "./utils/logger";
import { UserCleanupService } from "./services/user-cleanup.service";

const server = http.createServer(app);
const PORT = env.port || 3000;

let isShuttingDown = false;

async function startServer() {
  try {
    logger.info("🚀 Starting server initialization...");

    await connectDB();
    logger.info("✅ Database connected successfully");

    
    await new Promise<void>((resolve, reject) => {
      server.listen(PORT, "0.0.0.0", () => {
        logger.info(`🌐 Server running at http://localhost:${PORT}`);
        resolve();
      });

      server.on("error", reject);
    });

    setTimeout(() => {
      try {
        UserCleanupService.scheduleCleanup();
        logger.info("✅ User cleanup service scheduled");
      } catch (error) {
        logger.error("❌ Cleanup service initialization failed:", error);
      }
    }, 1000);

    logger.info("✅ Server initialization completed successfully");
  } catch (error) {
    logger.error("💥 Server startup failed:", error);
    await gracefulShutdown(1);
  }
}

async function gracefulShutdown(exitCode: number = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info("🛑 Initiating graceful shutdown...");

  try {
    logger.info("⏳ Stopping background services...");
    if (typeof UserCleanupService.stopCleanup === "function") {
      try {
        UserCleanupService.stopCleanup();
      } catch (error) {
        logger.warn("⚠️ Cleanup service stop failed:", error);
      }
    }

    logger.info("⏳ Closing database connections...");
    await disconnectDB();

    logger.info("⏳ Closing HTTP server...");
    await new Promise<void>((resolve) => {
      server.close(() => {
        logger.info("✅ HTTP server closed");
        resolve();
      });

      setTimeout(() => {
        logger.warn("⚠️ Forcing server closure after timeout");
        resolve();
      }, 30000);
    });

    logger.info(
      `✅ Graceful shutdown completed ${
        exitCode === 0 ? "successfully" : "with errors"
      }`
    );
    process.exit(exitCode);
  } catch (error) {
    logger.error("💥 Graceful shutdown failed:", error);
    process.exit(1);
  }
}

function setupProcessHandlers() {
  process.on("SIGINT", () => {
    logger.info("Received SIGINT signal");
    gracefulShutdown(0);
  });

  process.on("SIGTERM", () => {
    logger.info("Received SIGTERM signal");
    gracefulShutdown(0);
  });

  process.on("uncaughtException", (error: Error) => {
    logger.error("💥 Uncaught Exception:", error);
    gracefulShutdown(1);
  });

  process.on("unhandledRejection", (reason: any, promise: Promise<any>) => {
    logger.error("💥 Unhandled Rejection at:", promise, "reason:", reason);
    gracefulShutdown(1);
  });
}

app.get("/health", (req, res) => {
  if (isShuttingDown) {
    return res.status(503).json({
      status: "shutting_down",
      timestamp: new Date().toISOString(),
    });
  }

  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

setupProcessHandlers();

startServer().catch((error) => {
  logger.error("💥 Fatal error during startup:", error);
  process.exit(1);
});
