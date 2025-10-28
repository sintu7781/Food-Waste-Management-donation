import { Router } from "express";
import { authenticateUser } from "../middlewares/auth.middleware";
import {
  createOrganization,
  deleteOrganization,
  getOrganizationById,
  listOrganizations,
  restoreOrganization,
  updateOrganization,
} from "../controllers/organization.controller";

const router = Router();

router.use(authenticateUser);

router.route("/").post(createOrganization).get(listOrganizations);

router
  .route("/:id")
  .get(getOrganizationById)
  .put(updateOrganization)
  .delete(deleteOrganization);

router.route("/:id/restore").patch(restoreOrganization);

export default router;
