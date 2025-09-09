import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { db } from "../lib/prisma";
import bcrypt from "bcrypt";
import { ApiResponse } from "../utils/ApiResponse";
import jwt, { SignOptions, Secret } from "jsonwebtoken";
import env from "../config/env";
import { LoginInput, RegisterInput } from "../validation/user.schema";
import crypto from "crypto";

const options = {
  httpOnly: true,
  secure: env.nodeEnv === "devlopment",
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
    console.error(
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

const register = asyncHandler(async (req: Request, res: Response) => {
  const { username, email, password }: RegisterInput = req.body;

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

  return res
    .status(201)
    .json(new ApiResponse(201, userResponse, "User created successfully"));
});

const login = asyncHandler(async (req: Request, res: Response) => {
  const { emailOrUsername, password }: LoginInput = req.body;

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

export { register, login, logout, logoutAllDevices, refreshAccessToken };
