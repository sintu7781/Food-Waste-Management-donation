import express, { Application } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler } from "./middlewares/error.middleware";

const app: Application = express();

app.use(helmet());

app.use(cors({ origin: "http://localhost:5173", credentials: true }));

app.use(express.json({ limit: "10mb" }));

app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

app.use(morgan("dev"));

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    message: "Food Waste Management API is healthy 🚀",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
  });
});

import authRoute from "./routes/auth.route";
import userRoute from "./routes/user.route";
import foodRoute from "./routes/food.route";
import donationRoute from "./routes/donation.route";
import ngoRoute from "./routes/ngo.route";
import organizationRoute from "./routes/organization.route";
import deliveryRoute from "./routes/delivery.route";
import notificationRoute from "./routes/notification.route";

app.use("/api/auth", authRoute);

app.use("/api/users", userRoute);

app.use("/api/foods", foodRoute);

app.use("/api/donations", donationRoute);

app.use("/api/ngos", ngoRoute);

app.use("/api/organizations", organizationRoute);

app.use("/api/deliveries", deliveryRoute);

app.use("/api/notifications", notificationRoute);

app.use(errorHandler);

export default app;
