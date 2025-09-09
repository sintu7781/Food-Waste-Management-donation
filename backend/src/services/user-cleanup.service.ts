import { db } from "../lib/prisma";
import { schedule, ScheduledTask } from "node-cron";
import logger from "../utils/logger";

export class UserCleanupService {
  private static cleanupTask: ScheduledTask | null = null;

  static scheduleCleanup() {
    if (this.cleanupTask) {
      logger.warn("⚠️ Cleanup task already scheduled");
      return;
    }

    try {
      this.cleanupTask = schedule("0 2 * * *", async () => {
        try {
          logger.info("🧹 Starting scheduled user cleanup...");

          const deletionResult = await this.permanentlyDeleteExpiredUsers();
          const warningResult = await this.sendDeletionWarnings();

          logger.info("✅ Cleanup completed", {
            deleted: deletionResult.deleted,
            warned: warningResult.warned,
          });
        } catch (error) {
          logger.error("❌ Scheduled cleanup failed:", error);
        }
      });

      logger.info("✅ User cleanup service scheduled daily at 2:00 AM");
    } catch (error) {
      logger.error("❌ Failed to schedule cleanup task:", error);
    }
  }

  static async stopCleanup() {
    if (!this.cleanupTask) {
      return;
    }

    try {
      this.cleanupTask.stop();
      this.cleanupTask = null;
      logger.info("✅ Cleanup service stopped");
    } catch (error) {
      logger.error("❌ Error stopping cleanup service:", error);
      this.cleanupTask = null;
      throw error;
    }
  }

  static async permanentlyDeleteExpiredUsers() {
    try {
      const now = new Date();

      const usersToDelete = await db.model.user.findMany({
        where: {
          deletedAt: { not: null },
          scheduledDeleteAt: { lte: now },
        },
        select: {
          publicId: true,
          email: true,
          username: true,
          scheduledDeleteAt: true,
        },
      });

      if (usersToDelete.length === 0) {
        console.log("No users scheduled for permanent deletion");
        return { deleted: 0 };
      }

      console.log(`Found ${usersToDelete.length} users for permanent deletion`);

      const deletionResult = await db.model.user.deleteManyHard({
        where: {
          id: { in: usersToDelete.map((u) => u.id) },
        },
      });

      console.log(
        `Permanently deleted ${deletionResult.count} users after 30 days:`,
        usersToDelete.map((u) => u.email)
      );

      return {
        deleted: deletionResult.count,
        users: usersToDelete,
      };
    } catch (error: any) {
      console.error("Permanent deletion error:", error);
      throw error;
    }
  }

  static async sendDeletionWarnings() {
    try {
      const sevenDaysFromNow = new Date();

      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      const usersToWarn = await db.model.user.findMany({
        where: {
          deletedAt: { not: null },
          scheduledDeleteAt: {
            lte: sevenDaysFromNow,
            gt: new Date(),
          },
        },
        select: {
          publicId: true,
          email: true,
          username: true,
          scheduledDeleteAt: true,
        },
      });

      for (const user of usersToWarn) {
        const daysLeft = Math.ceil(
          (user.scheduledDeleteAt!.getTime() - Date.now()) /
            (1000 * 60 * 60 * 24)
        );

        console.log(
          `Warning: User ${user.email} will be permanently deleted in ${daysLeft} days`
        );
      }

      return { warned: usersToWarn.length };
    } catch (error) {
      console.error("Deletion warning error:", error);
      throw error;
    }
  }

  static async runCleanupNow() {
    try {
      logger.info("🔧 Starting manual cleanup...");
      const deletionResult = await this.permanentlyDeleteExpiredUsers();
      const warningResult = await this.sendDeletionWarnings();

      logger.info("✅ Manual cleanup completed", {
        deleted: deletionResult.deleted,
        warned: warningResult.warned,
      });

      return { ...deletionResult, ...warningResult };
    } catch (error) {
      logger.error("❌ Manual cleanup failed:", error);
      throw error;
    }
  }
}
