import { Router } from "express";
import {
  login,
  logout,
  logoutAllDevices,
  refreshAccessToken,
  register,
} from "../controllers/auth.controller";
import { validateRequest } from "../middlewares/validation.middleware";
import { loginSchema, registerSchema } from "../validation/user.schema";
import { authenticateUser } from "../middlewares/auth.middleware";

const router = Router();

router.route("/signup").post(validateRequest(registerSchema), register);

router.route("/login").post(validateRequest(loginSchema), login);

router.route("/logout").post(authenticateUser, logout);

router.route("/logout-all").post(authenticateUser, logoutAllDevices);

router.route("/refresh").post(authenticateUser, refreshAccessToken);

export default router;
