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

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    message: "Food Waste Management API is healthy 🚀",
  });
});

app.use(errorHandler);

export default app;
