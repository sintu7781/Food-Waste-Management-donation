import { Router } from "express";
import { authenticateUser } from "../middlewares/auth.middleware";
import {
  createNGO,
  deleteNGO,
  getNGOById,
  listNGOs,
  restoreNGO,
  updateNGO,
} from "../controllers/ngo.controller";

const router = Router();

router.use(authenticateUser);

router.route("/").post(createNGO).get(listNGOs);

router.route("/:id").get(getNGOById).put(updateNGO).delete(deleteNGO);

router.route("/:id/restore").patch(restoreNGO);

export default router;
