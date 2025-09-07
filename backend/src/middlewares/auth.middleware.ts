import { Request, Response, NextFunction } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import jwt, { Secret } from "jsonwebtoken";
import env from "../config/env";
import { db } from "../lib/prisma";

const ACCESS_SECRET: Secret = env.accessTokenSecret;

export interface AuthRequest extends Request {
  user?: {
    id: string;
    publicId: string;
    username: string;
    email: string;
    role: string;
  };
}

const authenticateUser = asyncHandler(
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const accessToken = authHeader?.startsWith("Bearer ")
        ? authHeader.split(" ")[1]
        : null;

      if (!accessToken) {
        throw new ApiError(401, "Access token missing");
      }

      let decoded: any;
      try {
        decoded = jwt.verify(accessToken, ACCESS_SECRET) as {
          userId: string;
        };
      } catch (error: any) {
        throw new ApiError(401, "Invalid or expired accessToken");
      }

      const user = await db.model.user.findUnique({
        where: { id: decoded.userId },
      });

      if (!user || user.deletedAt) {
        throw new ApiError(401, "User not found or deleted");
      }

      req.user = {
        id: user.id,
        publicId: user.publicId,
        username: user.username,
        email: user.email,
        role: user.role,
      };

      return next();
    } catch (error: any) {
      if (error.name !== "TokenExpiredError") {
        throw new ApiError(401, "Unauthorized", error.message);
      }
    }
  }
);

const authorizeRoles = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new ApiError(403, "User not authenticated");
    }

    if (!roles.includes(req.user.role)) {
      throw new ApiError(
        403,
        "You do not have permission to perform this action"
      );
    }

    next();
  };
};

export { authenticateUser, authorizeRoles };
