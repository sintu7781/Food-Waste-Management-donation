import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { db } from "../lib/prisma";
import { ApiResponse } from "../utils/ApiResponse";
import { Prisma } from "@prisma/client";
import { createNotification } from "./notification.controller";

const createOrganization = asyncHandler(async (req: Request, res: Response) => {
  const { name, type, address, meta } = req.body;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can create organizations.");
  }

  const existing = await db.model.organization.findFirst({
    where: { name: { equals: name, mode: "insensititve" } },
  });

  if (existing) {
    throw new ApiError(400, "Organization already exists with this name.");
  }

  const organization = await db.model.organization.create({
    data: {
      name,
      type,
      address: address
        ? typeof address === "string"
          ? JSON.parse(address)
          : address
        : undefined,
      meta: meta
        ? typeof meta === "string"
          ? JSON.parse(meta)
          : meta
        : undefined,
    },
  });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Created organization ${organization.name}`,
      meta: { organizationId: organization.id },
    },
  });

  const admins = await db.model.user.findMany({ where: { role: "ADMIN" } });

  for (const admin of admins) {
    await createNotification(
      admin.id,
      `A new organization "${organization.name}" has been created.`
    );
  }

  return res
    .status(201)
    .json(
      new ApiResponse(201, organization, "Organization created successfully.")
    );
});

const listOrganizations = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    limit = 10,
    search = "",
    includeDeleted = false,
  } = req.query as any;

  const skip = (Number(page) - 1) * Number(limit);

  const where: Prisma.OrganizationWhereInput = {
    deletedAt: includeDeleted ? undefined : null,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { type: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [organization, total] = await Promise.all([
    db.model.organization.findMany({
      where,
      include: {
        ngos: { select: { id: true, name: true } },
        users: { select: { id: true, username: true, role: true } },
      },
      skip,
      take: Number(limit),
      orderBy: { createdAt: "desc" },
    }),
    db.model.organization.count({ where }),
  ]);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { organization, total, page: Number(page) },
        "Organizations fetched successfully."
      )
    );
});

const getOrganizationById = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;

    const organization = await db.model.organization.findUnique({
      where: { id },
      include: {
        ngos: {
          select: {
            id: true,
            name: true,
            email: true,
            deletedAt: true,
          },
        },
        users: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true,
            status: true,
          },
        },
      },
    });

    if (!organization || organization.deletedAt) {
      throw new ApiError(404, "Organization not found or deleted.");
    }

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          organization,
          "Organization details fetched successfully."
        )
      );
  }
);

const updateOrganization = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, type, address, meta } = req.body;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can update organizations.");
  }

  const organization = await db.model.organization.findUnique({
    where: { id },
  });

  if (!organization || organization.deletedAt) {
    throw new ApiError(404, "Organization not found or deleted.");
  }

  const updated = await db.model.organization.update({
    where: { id },
    data: {
      name: name || organization.name,
      type: type || organization.type,
      address: address
        ? typeof address === "string"
          ? JSON.parse(address)
          : address
        : organization.address,
      meta: meta
        ? typeof meta === "string"
          ? JSON.parse(meta)
          : meta
        : organization.meta,
    },
  });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Updated organization ${id}`,
    },
  });

  const orgUsers = await db.model.user.findMany({
    where: { organizationId: id },
  });

  for (const user of orgUsers) {
    await createNotification(
      user.id,
      `Organization "${updated.name}" details were updated by Admin.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, updated, "Organization updated successfully."));
});

const deleteOrganization = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can delete organizations.");
  }

  const organization = await db.model.organization.findFirst({ where: { id } });

  if (!organization || organization.deletedAt) {
    throw new ApiError(404, "Organization not found or already deleted.");
  }

  await db.model.organization.delete({ where: { id } });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Soft deleted organization ${id}`,
    },
  });

  const orgUsers = await db.model.user.findMany({
    where: { organizationId: id },
  });

  for (const user of orgUsers) {
    await createNotification(
      user.id,
      `Organization "${organization.name}" has been deleted by Admin.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Organization soft-deleted successfully."));
});

const restoreOrganization = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;

    if (req.user?.role !== "ADMIN") {
      throw new ApiError(403, "Only admins can restore organizations.");
    }

    const organization = await db.model.organization.findUnique({
      where: { id },
    });

    if (!organization || !organization.deletedAt) {
      throw new ApiError(404, "Organization not found or not deleted.");
    }

    const restored = await db.model.organization.restore({ where: { id } });

    await db.model.auditLog.create({
      data: {
        userId: req.user?.id,
        action: `Restored organization ${id}`,
      },
    });

    const orgUsers = await db.model.user.findMany({
      where: { organizationId: id },
    });

    for (const user of orgUsers) {
      await createNotification(
        user.id,
        `Organization "${organization.name}" has been restored by Admin.`
      );
    }

    return res
      .status(200)
      .json(
        new ApiResponse(200, restored, "Organization restored successfully.")
      );
  }
);

export {
  createOrganization,
  listOrganizations,
  getOrganizationById,
  updateOrganization,
  deleteOrganization,
  restoreOrganization,
};
