import { Router } from "express";
import { authenticateUser } from "../middlewares/auth.middleware";
import {
  deleteUser,
  getCurrentUser,
  getRestorationStatus,
  getUserById,
  getUsers,
  getUserStats,
  restoreAccount,
  updateAccountDetails,
} from "../controllers/user.controller";
import { validateRequest } from "../middlewares/validation.middleware";
import { restoreAccountSchema } from "../validation/user.schema";

const router = Router();

router.route("/restore/status").get(getRestorationStatus);

router
  .route("/restore")
  .post(validateRequest(restoreAccountSchema), restoreAccount);

router.use(authenticateUser);

router.route("/:id").get(getUserById);

router.route("/").get(getCurrentUser);

router.route("/profile/stats").get(getUserStats);

router.route("/profile").patch(updateAccountDetails);

router.route("/delete").delete(deleteUser);

router.route("/admin/users").get(getUsers);

export default router;
