import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { db } from "../lib/prisma";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";

const createNotification = async (
  userId: string,
  message: string
): Promise<void> => {
  try {
    await db.model.notification.create({
      data: {
        userId,
        message,
      },
    });
  } catch (err) {
    console.error("❌ Failed to create notification:", err);
  }
};

const getNotifications = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, "Unauthorized");

  const notifications = await db.model.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return res
    .status(200)
    .json(
      new ApiResponse(200, notifications, "Notifications fetched successfully.")
    );
});

const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id;

  const notification = await db.model.notification.findUnique({
    where: { id },
  });

  if (!notification || notification.userId !== userId)
    throw new ApiError(404, "Notification not found or unauthorized");

  const updated = await db.model.notification.update({
    where: { id },
    data: { read: true },
  });

  return res
    .status(200)
    .json(new ApiResponse(200, updated, "Notification marked as read."));
});

const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, "Unauthorized");

  await db.model.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "All notifications marked as read."));
});

const deleteNotification = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.user?.id;

  const notification = await db.model.notification.findUnique({
    where: { id },
  });

  if (!notification || notification.userId !== userId)
    throw new ApiError(404, "Notification not found or unauthorized");

  await db.model.notification.delete({ where: { id } });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Notification deleted successfully."));
});

export {
  createNotification,
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
