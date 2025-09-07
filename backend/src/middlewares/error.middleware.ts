import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";

const errorHandler = (
  err: ApiError | Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const statusCode = err instanceof ApiError ? err.statusCode : 500;
  const message = err.message || "Something went wrong";
  const errors = err instanceof ApiError ? err.errors : [];

  console.error("❌ Error:", {
    message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
    body: process.env.NODE_ENV === "development" ? req.body : "[HIDDEN]",
  });

  return res.status(statusCode).json(
    new ApiResponse(
      statusCode,
      {
        errors,
        ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
      },
      message
    )
  );
};

export { errorHandler };
