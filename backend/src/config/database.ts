// src/config/database.ts
import { prisma } from "../lib/prisma";
import logger from "../utils/logger";

export async function connectDB() {
  try {
    await prisma.$connect();
    logger.info("✅ Database connected successfully");
  } catch (error) {
    logger.error("❌ Database connection failed", error);
    process.exit(1);
  }
}

export async function disconnectDB() {
  try {
    await prisma.$disconnect();
    logger.info("🔌 Database disconnected");
  } catch (error) {
    logger.error("⚠️ Error while disconnecting DB", error);
  }
}
