import { Router } from "express";
import { authenticateUser } from "../middlewares/auth.middleware";
import {
  createDonation,
  deleteDonation,
  getAllDonations,
  getDonationById,
  restoreDontion,
  updateDonation,
} from "../controllers/donation.controller";

const router = Router();

router.use(authenticateUser);

router.route("/").post(createDonation).get(getAllDonations);

router
  .route("/:id")
  .get(getDonationById)
  .put(updateDonation)
  .delete(deleteDonation);

router.route("/:id/restore").patch(restoreDontion);

export default router;
