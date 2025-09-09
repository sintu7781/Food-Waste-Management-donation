import { Request, Response, NextFunction } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import jwt, { Secret } from "jsonwebtoken";
import env from "../config/env";
import { db } from "../lib/prisma";
import { UserRole } from "@prisma/client";

const ACCESS_SECRET: Secret = env.accessTokenSecret;

const authenticateUser = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      console.log(authHeader);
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
          publicId: string;
          username: string;
          email: string;
          role: UserRole;
          twoFactorEnabled: boolean;
        };
      } catch (error: any) {
        throw new ApiError(401, "Invalid or expired accessToken");
      }

      const user = await db.model.user.findUnique({
        where: { id: decoded.userId, deletedAt: null },
        select: {
          id: true,
          publicId: true,
          username: true,
          email: true,
          fullName: true,
          avatarUrl: true,
          role: true,
          status: true,
          twoFactorEnabled: true,
          lockedUntil: true,
        },
      });

      if (!user || user.deletedAt) {
        throw new ApiError(401, "User not found or deleted");
      }

      if (user.status !== "PENDING") {
        throw new ApiError(403, "Account is not active");
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw new ApiError(423, "Account is temporarily locked");
      }

      req.user = {
        id: user.id,
        publicId: user.publicId,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        role: user.role,
        status: user.status,
        twoFactorEnabled: user.twoFactorEnabled,
      };

      req.startTime = Date.now();
      req.requestId = Math.random().toString(36).substring(7);

      return next();
    } catch (error: any) {
      if (error instanceof jwt.JsonWebTokenError) {
        return res.status(401).json({
          success: false,
          message: "Invalid or expired token",
        });
      }

      console.error("Authentication error:", error);
      res.status(500).json({
        success: false,
        message: "Authentication failed",
      });
    }
  }
);

const authorizeRequire = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }
  next();
};

const authorizeRoles = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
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

export { authenticateUser, authorizeRequire, authorizeRoles };
