import { Router } from "express";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from "../controllers/notification.controller";
import { authenticateUser } from "../middlewares/auth.middleware";

const router = Router();

router.use(authenticateUser);

router.get("/", getNotifications);

router.patch("/:id/read", markAsRead);

router.patch("/read-all", markAllAsRead);

router.delete("/:id", deleteNotification);

export default router;
