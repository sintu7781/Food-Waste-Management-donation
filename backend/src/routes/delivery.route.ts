import { Router } from "express";
import { authenticateUser } from "../middlewares/auth.middleware";
import {
  assignDelivery,
  createDelivery,
  deleteDelivery,
  getDeliveryById,
  listDeliveries,
  restoreDelivery,
  updateDeliveryStatus,
} from "../controllers/delivery.controller";

const router = Router();

router.use(authenticateUser);

router.route("/").post(createDelivery).get(listDeliveries);

router.route("/:id/assign").put(assignDelivery);

router.route("/:id/status").put(updateDeliveryStatus);

router.route("/:id").get(getDeliveryById).delete(deleteDelivery);

router.route("/:id/restore").patch(restoreDelivery);

export default router;
