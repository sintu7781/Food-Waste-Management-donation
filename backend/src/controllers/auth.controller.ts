import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { db } from "../lib/prisma";
import bcrypt from "bcrypt";
import { ApiResponse } from "../utils/ApiResponse";
import jwt, { SignOptions, Secret } from "jsonwebtoken";
import env from "../config/env";
import {
  ForgetPasswordInput,
  forgetPasswordSchema,
  LoginInput,
  loginSchema,
  RegisterInput,
  registerSchema,
} from "../validation/user.schema";
import crypto from "crypto";
import logger from "../utils/logger";
import z from "zod";
import { sendEmail } from "../services/email.service";

const options = {
  httpOnly: true,
  secure: env.nodeEnv === "development",
  samesite: "strict",
  path: "/api/auth/refresh",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

interface TokenPayload {
  userId: string;
  email: string;
}

const ACCESS_SECRET: Secret = env.accessTokenSecret;
const REFRESH_SECRET: Secret = env.refreshTokenSecret;

const accessExpiresIn = env.accessTokenExpiresIn as SignOptions["expiresIn"];
const refreshExpiresIn = env.refreshTokenExpiresIn as SignOptions["expiresIn"];

const generateTokens = async (payload: TokenPayload) => {
  try {
    const accessToken = jwt.sign(payload, ACCESS_SECRET, {
      expiresIn: accessExpiresIn,
    });

    const refreshToken = jwt.sign(payload, REFRESH_SECRET, {
      expiresIn: refreshExpiresIn,
    });

    return { accessToken, refreshToken };
  } catch (error) {
    logger.error(
      `Error while generating access and refresh tokens !!! ${error}`
    );
    throw new ApiError(
      500,
      "Something went wrong while generating access and refresh tokens"
    );
  }
};

const deriveTokenId = (token: string) => {
  return crypto.createHash("sha256").update(token).digest("hex").slice(0, 32);
};

const calcRefreshExpiry = (days = 30) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

const saveRefreshToken = async (refreshToken: string, userId: string) => {
  const tokenId = deriveTokenId(refreshToken);

  const tokenHash = await bcrypt.hash(refreshToken, 12);

  const expiresAt = calcRefreshExpiry(30);

  await db.model.refreshToken.create({
    data: { tokenId, tokenHash, userId, expiresAt },
  });
};

const getClientInfo = (req: Request) => {
  const ip = (req.ip || req.connection.remoteAddress) ?? "";
  const userAgent = req.get("User-Agent") || "Unknown device";

  return {
    ip,
    userAgent,
    timestamp: new Date().toISOString(),
  };
};

const register = asyncHandler(async (req: Request, res: Response) => {
  const result = registerSchema.safeParse(req.body);

  if (!result.success) {
    const errorMessages = result.error.issues
      .map((issue) => issue.message)
      .join(", ");
    throw new ApiError(400, errorMessages);
  }

  const { username, email, password }: RegisterInput = result.data;

  if (!username || !email || !password) {
    throw new ApiError(400, "All fields are required");
  }

  const emailLower = email.toLowerCase();
  const usernameLower = username.toLowerCase();

  const userExists = await db.model.user.findFirst({
    where: {
      OR: [{ emailLower }, { usernameLower }],
    },
  });

  if (userExists) {
    if (
      userExists.emailLower === emailLower &&
      userExists.usernameLower === usernameLower
    ) {
      throw new ApiError(400, "Email and Username both are in use");
    }
    if (userExists.emailLower === emailLower) {
      throw new ApiError(400, "Email already in use");
    }

    if (userExists.usernameLower === usernameLower) {
      throw new ApiError(400, "Username already in use");
    }
  }
  const salt = await bcrypt.genSalt(12);
  const hashedPass = await bcrypt.hash(password, salt);

  const newUser = await db.model.user.create({
    data: {
      username,
      usernameLower,
      emailLower,
      email,
      passwordHash: hashedPass,
    },
  });

  const userResponse = {
    id: newUser.publicId,
    username: newUser.username,
    email: newUser.email,
    role: newUser.role,
    status: newUser.status,
    createdAt: newUser.createdAt,
  };

  try {
    await sendEmail({
      to: email,
      subject: "Welcome to Our App!",
      template: "welcome",
      context: {
        name: username,
        verificationLink: "https://yourapp.com/verify?token=abc123",
      },
    });
  } catch (emailError) {
    logger.error("Failed to send welcome email:", emailError);
  }

  return res
    .status(201)
    .json(new ApiResponse(201, userResponse, "User created successfully"));
});

const login = asyncHandler(async (req: Request, res: Response) => {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    const errorMessages = result.error.issues
      .map((issue) => issue.message)
      .join(", ");
    throw new ApiError(400, errorMessages);
  }

  const { emailOrUsername, password }: LoginInput = result.data;

  if (!emailOrUsername || !password) {
    throw new ApiError(400, "Email/Username and password required");
  }

  const identifierLower = emailOrUsername.toLowerCase();

  const user = await db.model.user.findFirst({
    where: {
      OR: [{ emailLower: identifierLower }, { usernameLower: identifierLower }],
      deletedAt: null,
    },
  });

  if (!user) {
    throw new ApiError(404, "Invalid credentials");
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ApiError(423, "Account is temporarily locked");
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    await db.model.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: { increment: 1 },
        lockedUntil:
          user.failedLoginAttempts + 1 >= 5
            ? new Date(Date.now() + 15 * 60 * 1000)
            : null,
      },
    });
    throw new ApiError(401, "Invalid credentials");
  }

  await db.model.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      lastActiveAt: new Date(),
    },
  });

  const payload: TokenPayload = {
    userId: user.id,
    email: user.emailLower,
  };

  const { accessToken, refreshToken } = await generateTokens(payload);

  await saveRefreshToken(refreshToken, user.id);

  const userResponse = {
    id: user.publicId,
    username: user.username,
    email: user.email,
    role: user.role,
    status: user.status,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
  };

  const clientInfo = getClientInfo(req);
  const isNewDevice = await checkIfNewDevice(user.id, clientInfo);

  if (isNewDevice) {
    try {
      await sendEmail({
        to: user.email,
        subject: "New Login Detected",
        template: "new-login",
        context: {
          name: user.fullName || user.username,
          device: clientInfo.userAgent,
          location: clientInfo.ip,
          timestamp: new Date().toLocaleString(),
          changePasswordLink: `${env.clientUrl}/change-password`,
          supportContact: env.supportEmail,
        },
      });
      logger.info(`New login notification sent to: ${user.email}`);
    } catch (emailError) {
      logger.error("Failed to send new login notification:", emailError);
    }
  }

  return res
    .status(200)
    .cookie("refreshToken", refreshToken, options)
    .header("Authorization", `Bearer ${accessToken}`)
    .json(
      new ApiResponse(
        200,
        { user: userResponse, accessToken },
        "User login successfully"
      )
    );
});

const checkIfNewDevice = async (
  userId: string,
  clientInfo: any
): Promise<boolean> => {
  try {
    // In a real implementation, you might store and check device fingerprints
    // For simplicity, we'll just return true to always notify on login
    return true;
  } catch (error) {
    logger.error("Error checking device:", error);
    return true;
  }
};

const logout = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies.refreshToken;

  if (!token) {
    return res.sendStatus(204);
  }

  const tokenId = deriveTokenId(token);

  await db.model.refreshToken.deleteMany({ where: { tokenId } });

  return res
    .status(200)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "Logged out successfully"));
});

const logoutAllDevices = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, "Not authenticated");
  }

  await db.model.refreshToken.deleteMany({
    where: { userId: req.user.id },
  });

  try {
    await sendEmail({
      to: req.user.email,
      subject: "Logged Out From All Devices",
      template: "logout-all",
      context: {
        name: req.user.fullName || req.user.username,
        timestamp: new Date().toLocaleString(),
        supportContact: env.supportEmail,
      },
    });
    logger.info(`Logout all notification sent to: ${req.user.email}`);
  } catch (emailError) {
    logger.error("Failed to send logout all notification:", emailError);
  }

  return res
    .status(200)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "Logged out from all devices successfully"));
});

const refreshAccessToken = asyncHandler(async (req: Request, res: Response) => {
  const oldToken = req.cookies.refreshToken;

  if (!oldToken) throw new ApiError(401, "No refresh token provided");

  let decoded: any;
  try {
    decoded = jwt.verify(oldToken, REFRESH_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const oldTokenId = deriveTokenId(oldToken);

  const stored = await db.model.refreshToken.findUnique({
    where: { tokenId: oldTokenId },
  });

  if (!stored) {
    await db.model.refreshToken.deleteMany({
      where: { userId: decoded.userId },
    });
    throw new ApiError(
      403,
      "Suspicious token reuse detected. Sessions revoked."
    );
  }

  const isMatch = await bcrypt.compare(oldToken, stored.tokenHash);

  if (!isMatch) {
    await db.model.refreshToken.deleteMany({
      where: { userId: decoded.userId },
    });
    throw new ApiError(403, "Invalid refresh token. Sessions revoked.");
  }

  if (stored.expiresAt < new Date()) {
    await db.model.refreshToken.delete({
      where: { tokenId: stored.tokenId },
    });
    throw new ApiError(403, "Refresh token expired");
  }

  const payload: TokenPayload = {
    userId: decoded.userId,
    email: decoded.email,
  };

  const { accessToken, refreshToken: newRefreshToken } = await generateTokens(
    payload
  );

  const newTokenId = deriveTokenId(newRefreshToken);
  const newTokenHash = await bcrypt.hash(newRefreshToken, 12);
  const newExpiresAt = calcRefreshExpiry(30);

  await db.$transaction([
    db.model.refreshToken.delete({ where: { tokenId: oldTokenId } }),
    db.model.refreshToken.create({
      data: {
        tokenId: newTokenId,
        tokenHash: newTokenHash,
        userId: decoded.userId,
        expiresAt: newExpiresAt,
      },
    }),
  ]);

  return res
    .status(200)
    .cookie("refreshToken", newRefreshToken, options)
    .json(
      new ApiResponse(200, accessToken, "Access token refresh successfully")
    );
});

const forgetPassword = asyncHandler(async (req: Request, res: Response) => {
  try {
    const result = forgetPasswordSchema.safeParse(req.body);

    if (!result.success) {
      const errorMessages = result.error.issues
        .map((issue) => issue.message)
        .join(", ");
      throw new ApiError(400, errorMessages);
    }

    const { emailOrUsername }: ForgetPasswordInput = result.data;

    const identifierLower = emailOrUsername.toLowerCase();

    const user = await db.model.user.findUnique({
      where: {
        OR: [
          { emailLower: identifierLower },
          { usernameLower: identifierLower },
        ],
      },
      select: {
        id: true,
        publicId: true,
        email: true,
        username: true,
        fullName: true,
        status: true,
        deleteAt: true,
      },
    });

    if (!user) {
      logger.info(
        `Password reset requested for non-existent email or username: ${emailOrUsername}`
      );
      return res
        .status(200)
        .json(
          new ApiResponse(
            200,
            {},
            "If the email exists, password reset instructions have been sent"
          )
        );
    }

    if (user.status !== "ACTIVE" || user.deletedAt) {
      logger.warn(
        `Password reset attempt for inactive/deleted user: ${emailOrUsername}`
      );
      return res
        .status(200)
        .json(
          new ApiResponse(
            200,
            {},
            "If the email exists, password reset instructions have been sent"
          )
        );
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    const resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.model.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: resetTokenHash,
        passwordResetExpires: resetTokenExpires,
        refreshTokens: {
          deleteMany: {},
        },
      },
    });

    const resetUrl = `${env.clientUrl}/reset-password?token=${resetToken}&id=${user.publicId}`;

    try {
      await sendEmail({
        to: user.email,
        subject: "Password Reset Request",
        template: "password-reset",
        context: {
          name: user.fullName || "User",
          resetUrl,
          expiresIn: "1 hour",
          supportEmail: env.supportEmail,
        },
      });

      logger.info(`Password reset email sent to: ${user.email}`);
    } catch (emailError: any) {
      logger.error("Failed to send password reset email:", emailError);
    }

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          {},
          "If the email exists, password reset instructions have been sent"
        )
      );
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ApiError(400, "Invalid email address");
    }

    logger.error("Forget password error:", error);
    throw new ApiError(500, "Unable to process password reset request");
  }
});

export {
  register,
  login,
  logout,
  logoutAllDevices,
  refreshAccessToken,
  forgetPassword,
};
