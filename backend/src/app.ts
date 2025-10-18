import express, { Application } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler } from "./middlewares/error.middleware";

const app: Application = express();

app.use(helmet());

app.use(cors({ origin: "*" }));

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
import foodRouter from "./routes/food.route";

app.use("/api/auth", authRoute);

app.use("/api/users", userRoute);

app.use("/api/foods", foodRouter);

app.use(errorHandler);

export default app;
