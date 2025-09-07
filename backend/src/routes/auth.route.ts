import { Router } from "express";
import {
  login,
  logout,
  refreshAccessToken,
  register,
} from "../controllers/auth.controller";
import { validateRequest } from "../middlewares/validation.middleware";
import { loginSchema, registerSchema } from "../validation/user.schema";

const router = Router();

router.route("/signup").post(validateRequest(registerSchema), register);

router.route("/login").post(validateRequest(loginSchema), login);

router.route("/logout").post(logout);

router.route("/refresh").post(refreshAccessToken);

export default router;
