import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { db } from "../lib/prisma";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/ApiError";
import { z } from "zod";
import {
  ChangePasswordInput,
  changePasswordSchema,
  restoreAccountSchema,
  RestoreAccountInput,
} from "../validation/user.schema";
import logger from "../utils/logger";
import bcrypt from "bcrypt";
import { sendEmail } from "../services/email.service";
import env from "../config/env";

const options = {
  httpOnly: true,
  secure: env.nodeEnv === "development",
  samesite: "strict",
  path: "/api/auth/refresh",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

const userIdSchema = z.cuid();

const updateUserSchema = z
  .object({
    fullName: z.string().max(100).optional(),
    phone: z
      .string()
      .regex(/^\+?[0-9]{7,20}$/)
      .optional(),
    avatarUrl: z.url().max(512).optional(),
    address: z.any().optional(),
  })
  .refine(
    (data) => {
      return Object.keys(data).length > 0;
    },
    {
      message: "At least one field must be provided for update",
    }
  );

const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  const user = await db.model.user.findUnique({
    where: { id: userId },
    select: {
      publicId: true,
      username: true,
      email: true,
      emailVerifiedAt: true,
      phone: true,
      phoneVerifiedAt: true,
      fullName: true,
      avatarUrl: true,
      address: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
      lastLoginAt: true,
      lastActiveAt: true,
      createdAt: true,
      updatedAt: true,
      organization: {
        select: {
          publicId: true,
          name: true,
          type: true,
        },
      },
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const userResponse = {
    id: user.publicId,
    username: user.username,
    email: user.email,
    emailVerified: !!user.emailVerifiedAt,
    phone: user.phone,
    phoneVerified: !!user.phoneVerifiedAt,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    address: user.address,
    role: user.role,
    status: user.status,
    twoFactorEnabled: user.twoFactorEnabled,
    lastLoginAt: user.lastLoginAt,
    lastActiveAt: user.lastActiveAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    organization: user.organization,
  };

  return res
    .status(200)
    .json(
      new ApiResponse(200, userResponse, "Current user fetched successfully")
    );
});

const getUsers = asyncHandler(async (req: Request, res: Response) => {
  const users = await db.model.user.findMany({
    where: { deletedAt: false },
    select: {
      publicId: true,
      username: true,
      email: true,
      fullName: true,
      avatarUrl: true,
      phone: true,
      role: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      organization: {
        select: {
          publicId: true,
          name: true,
          type: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const usersResponse = users.map((user) => ({
    id: user.publicId,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    organization: user.organization,
  }));

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { users: usersResponse, count: users.length },
        "Users fetched successfully"
      )
    );
});

const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    userIdSchema.parse(id);
  } catch {
    throw new ApiError(400, "Invalid user ID format");
  }

  const user = await db.model.user.findUnique({
    where: { publicId: id },
    select: {
      publicId: true,
      username: true,
      email: true,
      fullName: true,
      avatarUrl: true,
      phone: true,
      role: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      organization: {
        select: {
          publicId: true,
          name: true,
          type: true,
        },
      },
      donations: {
        select: {
          publicId: true,
          status: true,
          createdAt: true,
          foods: {
            select: {
              name: true,
              quantity: true,
              unit: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const userResponse = {
    id: user.publicId,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    organization: user.organization,
    recentDonations: user.donations,
  };

  return res
    .status(200)
    .json(new ApiResponse(200, userResponse, "User fetched successfully"));
});

const updateAccountDetails = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;

    const validatedData = updateUserSchema.parse(req.body);

    if (Object.keys(validatedData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields provided for update",
      });
    }

    const updatedUser = await db.model.user.update({
      where: { id: userId },
      data: validatedData,
      select: {
        publicId: true,
        username: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        phone: true,
        address: true,
        role: true,
        status: true,
        updatedAt: true,
      },
    });

    const userResponse = {
      id: updatedUser.publicId,
      username: updatedUser.username,
      email: updatedUser.email,
      fullName: updatedUser.fullName,
      avatarUrl: updatedUser.avatarUrl,
      phone: updatedUser.phone,
      address: updatedUser.address,
      role: updatedUser.role,
      status: updatedUser.status,
      updatedAt: updatedUser.updatedAt,
    };

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          userResponse,
          "Account details updated successfully"
        )
      );
  }
);

const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const result = changePasswordSchema.safeParse(req.body);

  if (!result.success) {
    const errorMessages = result.error.issues
      .map((issue) => issue.message)
      .join(", ");
    throw new ApiError(400, errorMessages);
  }

  const { currentPassword, newPassword, confirmPassword }: ChangePasswordInput =
    result.data;

  if (newPassword !== confirmPassword) {
    throw new ApiError(
      400,
      "New password and confirm password don't match! Please enter correct password"
    );
  }

  if (!req.user) {
    throw new ApiError(401, "Not authenticated");
  }

  const userId = req.user.id;

  const user = await db.model.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      passwordHash: true,
      email: true,
      username: true,
      fullName: true,
    },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const isCurrentPasswordValid = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  );

  if (!isCurrentPasswordValid) {
    throw new ApiError(401, "Current password is incorrect");
  }

  if (newPassword === currentPassword) {
    throw new ApiError(
      400,
      "New password must be different from current password"
    );
  }

  const salt = await bcrypt.genSalt(12);
  const newHashedPassword = await bcrypt.hash(newPassword, salt);

  await db.model.user.update({
    where: { id: userId },
    data: {
      passwordHash: newHashedPassword,
      passwordResetToken: null,
      passwordResetExpires: null,
      refreshTokens: {
        deleteMany: {},
      },
    },
  });

  try {
    await sendEmail({
      to: user.email,
      subject: "Password Changed Successfully",
      template: "password-change-success",
      context: {
        name: user.fullName || user.username,
        timestamp: new Date().toLocaleString(),
        supportEmail: env.supportEmail,
      },
    });
    logger.info(`Password change success email sent to: ${user.email}`);
  } catch (emailError: any) {
    logger.error("Failed to send password change success email:", emailError);
  }

  return res
    .status(200)
    .clearCookie("refreshToken", options)
    .json(
      new ApiResponse(
        200,
        {},
        "Password changed successfully. Please login again."
      )
    );
});

const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  await db.model.user.delete({ where: { id: userId } });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Account deleted successfully"));
});

const getUserStats = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  const [donationStats, deliveryStats] = await Promise.all([
    db.model.donation.aggregate({
      where: { donorId: userId },
      _count: { id: true },
    }),

    db.model.delivery.aggregate({
      where: { assignedToId: userId },
      _count: { id: true },
    }),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        donations: { total: donationStats._count.id },
        deliveries: { total: deliveryStats._count.id },
      },
      "User status fetched successfully"
    )
  );
});

const restoreAccount = asyncHandler(async (req: Request, res: Response) => {
  const result = restoreAccountSchema.safeParse(req.body);

  if (!result.success) {
    const errorMessages = result.error.issues
      .map((issue) => issue.message)
      .join(", ");
    throw new ApiError(400, errorMessages);
  }

  const { emailOrUsername }: RestoreAccountInput = result.data;
  const identifierLower = emailOrUsername.toLowerCase();

  const user = await db.model.user.findFirstWithDeleted({
    where: {
      OR: [{ emailLower: identifierLower }, { usernameLower: identifierLower }],
    },
  });

  if (!user) {
    throw new ApiError(404, "No account found with this email/username");
  }

  if (!user.deletedAt) {
    throw new ApiError(400, "This account is already active");
  }

  if (user.scheduledDeleteAt && user.scheduledDeleteAt <= new Date()) {
    throw new ApiError(410, "Account has been permanently deleted");
  }

  const restoredUser = await db.model.user.restore({ id: user.id });

  return res
    .status(200)
    .json(new ApiResponse(200, restoredUser, "Account restored successfully"));
});

const getRestorationStatus = asyncHandler(
  async (req: Request, res: Response) => {
    try {
      const { emailOrUsername } = req.query;

      if (!emailOrUsername || typeof emailOrUsername !== "string") {
        throw new ApiError(
          400,
          "Email or username query parameter is required"
        );
      }

      const identifierLower = emailOrUsername.toLowerCase().trim();

      if (identifierLower.length === 0) {
        throw new ApiError(400, "Email or username cannot be empty");
      }

      const user = await db.model.user.findFirstWithDeleted({
        where: {
          OR: [
            { emailLower: identifierLower },
            { usernameLower: identifierLower },
          ],
        },
        select: {
          id: true,
          publicId: true,
          username: true,
          email: true,
          deletedAt: true,
          scheduledDeleteAt: true,
          status: true,
          restoredAt: true,
          createdAt: true,
        },
      });

      if (!user) {
        throw new ApiError(404, "No account found with this email or username");
      }

      let status: "ACTIVE" | "DELETED" | "PERMANENTLY_DELETED";
      let canRestore = false;
      let daysLeft = 0;
      let message: string;

      if (!user.deletedAt) {
        status = "ACTIVE";
        message = "Account is already active";
      } else if (
        user.scheduledDeleteAt &&
        user.scheduledDeleteAt <= new Date()
      ) {
        status = "PERMANENTLY_DELETED";
        message = "Account has been permanently deleted and cannot be restored";
      } else {
        status = "DELETED";
        daysLeft = user.scheduledDeleteAt
          ? Math.ceil(
              (user.scheduledDeleteAt.getTime() - Date.now()) /
                (1000 * 60 * 60 * 24)
            )
          : 30;

        canRestore = daysLeft > 0;

        message = canRestore
          ? `Account can be restored within ${daysLeft} day${
              daysLeft !== 1 ? "s" : ""
            }`
          : "Account restoration period has expired";
      }

      const responseData = {
        id: user.publicId,
        username: user.username,
        email: user.email,
        status,
        deletedAt: user.deletedAt,
        scheduledDeleteAt: user.scheduledDeleteAt,
        canRestore,
        daysLeft: canRestore ? Math.max(0, daysLeft) : 0,
        isActive: status === "ACTIVE",
        createdAt: user.createdAt,
      };

      return res.status(200).json(new ApiResponse(200, responseData, message));
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      logger.error("Restoration status check failed:", error);

      throw new ApiError(
        500,
        "Unable to check account status. Please try again later."
      );
    }
  }
);

export {
  getCurrentUser,
  getUsers,
  getUserById,
  updateAccountDetails,
  changePassword,
  deleteUser,
  getUserStats,
  restoreAccount,
  getRestorationStatus,
};
