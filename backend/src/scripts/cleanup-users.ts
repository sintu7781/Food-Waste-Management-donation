import { UserCleanupService } from "../services/user-cleanup.service";
import logger from "../utils/logger";

async function runCleanup() {
  try {
    logger.info("Starting manual user cleanup...");
    const result = await UserCleanupService.runCleanupNow();
    logger.info(`✅ Cleanup completed: ${result.deleted} users deleted`);
    process.exit(0);
  } catch (error) {
    logger.error("❌ Cleanup failed:", error);
    process.exit(1);
  }
}

runCleanup().catch((error) => {
  logger.error("❌ Unhandled error in cleanup script:", error);
  process.exit(1);
});
