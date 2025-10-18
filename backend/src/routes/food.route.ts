import { Router } from "express";
import { authenticateUser } from "../middlewares/auth.middleware";
import {
  createFood,
  deleteFood,
  getAllFoods,
  getFoodById,
  updateFood,
} from "../controllers/food.controller";

const router = Router();

router.use(authenticateUser);

router.route("/").post(createFood).get(getAllFoods);

router.route("/:id").get(getFoodById).put(updateFood).delete(deleteFood);

export default router;
