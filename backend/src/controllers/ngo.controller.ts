import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { db } from "../lib/prisma";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { Prisma } from "@prisma/client";
import { createNotification } from "./notification.controller";

const createNGO = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, phone, address, meta, organizationId } = req.body;

  const existing = await db.model.ngo.findUnique({ where: { email } });

  if (existing && !existing.deletedAt) {
    throw new ApiError(400, "NGO with this email already exists.");
  }

  const ngo = await db.model.ngo.create({
    data: {
      name,
      email,
      phone,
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
      organizationId: organizationId || null,
    },
  });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id || null,
      action: `Created NGO ${ngo.name}`,
      meta: { ngoId: ngo.id },
    },
  });

  const admins = await db.model.user.findMany({ where: { role: "ADMIN" } });

  for (const admin of admins) {
    await createNotification(
      admin.id,
      `A new NGO "${ngo.name}" has been registered with email ${ngo.email}.`
    );
  }

  const ngoUser = await db.model.user.findFirst({
    where: { email: ngo.email },
  });

  if (ngoUser) {
    await createNotification(
      ngoUser.id,
      `Welcome ${ngo.name}! Your NGO account has been created successfully.`
    );
  }

  return res
    .status(201)
    .json(new ApiResponse(201, ngo, "NGO created successfully."));
});

const listNGOs = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    limit = 10,
    search = "",
    includeDeleted = false,
    organizationId,
  } = req.query as any;

  const skip = (Number(page) - 1) * Number(limit);

  const where: Prisma.NGOWhereInput = {
    deletedAt: includeDeleted ? undefined : null,
    AND: [
      organizationId ? { organizationId: String(organizationId) } : {},
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const [ngos, total] = await Promise.all([
    db.model.ngo.findMany({
      where,
      include: {
        organization: { select: { id: true, name: true } },
        donations: { select: { id: true, status: true, createdAt: true } },
      },
      skip,
      take: Number(limit),
      orderBy: { createdAt: "desc" },
    }),
    db.model.ngo.count({ where }),
  ]);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { ngos, total, page: Number(page) },
        "NGOs fetched successfully."
      )
    );
});

const getNGOById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const ngo = await db.model.ngo.findUnique({
    where: { id },
    include: {
      organization: { select: { id: true, name: true } },
      donations: {
        include: {
          foods: true,
          donor: { select: { id: true, username: true, email: true } },
        },
      },
    },
  });

  if (!ngo || ngo.deletedAt) {
    throw new ApiError(404, "NGO not found or deleted.");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, ngo, "NGO details fetched successfully."));
});

const updateNGO = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, phone, address, meta, organizationId } = req.body;

  const ngo = await db.model.ngo.findUnique({ where: { id } });

  if (!ngo || ngo.deletedAt) {
    throw new ApiError(404, "NGO not found or deleted.");
  }

  if (req.user?.role !== "ADMIN" && req.user?.email !== ngo.email) {
    throw new ApiError(403, "You are not authorized to update this NGO.");
  }

  const updated = await db.model.ngo.update({
    where: { id },
    data: {
      name: name || ngo.name,
      phone: phone || ngo.phone,
      address: address
        ? typeof address === "string"
          ? JSON.parse(address)
          : address
        : ngo.address,
      meta: meta
        ? typeof meta === "string"
          ? JSON.parse(meta)
          : meta
        : ngo.meta,
      organizationId: organizationId ?? ngo.organizationId,
    },
  });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id || null,
      action: `Updated NGO ${id}`,
    },
  });

  const admins = await db.model.user.findMany({ where: { role: "ADMIN" } });

  for (const admin of admins) {
    await createNotification(
      admin.id,
      `NGO "${updated.name}" has been updated.`
    );
  }

  const ngoUser = await db.model.user.findFirst({
    where: { email: updated.email },
  });

  if (ngoUser) {
    await createNotification(
      ngoUser.id,
      `Your NGO profile "${updated.name}" has been successfully updated.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, updated, "NGO updated successfully."));
});

const deleteNGO = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can delete NGOs.");
  }

  const ngo = await db.model.ngo.findUnique({ where: { id } });

  if (!ngo || ngo.deletedAt) {
    throw new ApiError(404, "NGO not found or already deleted.");
  }

  await db.model.ngo.delete({
    where: { id },
  });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id || null,
      action: `Soft deleted NGO ${id}`,
    },
  });

  const ngoUser = await db.model.user.findFirst({
    where: { email: ngo.email },
  });

  if (ngoUser) {
    await createNotification(
      ngoUser.id,
      `Your NGO account "${ngo.name}" has been deleted by the admin.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "NGO soft-deleted successfully."));
});

const restoreNGO = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can restore NGOs.");
  }

  const ngo = await db.model.ngo.findUnique({ where: { id } });

  if (!ngo || !ngo.deletedAt) {
    throw new ApiError(404, "NGO not found or not deleted.");
  }

  const restored = await db.model.ngo.restore({ where: { id } });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id || null,
      action: `Restored NGO ${id}`,
    },
  });

  const ngoUser = await db.model.user.findFirst({
    where: { email: ngo.email },
  });

  if (ngoUser) {
    await createNotification(
      ngoUser.id,
      `Your NGO "${ngo.name}" has been restored by the admin.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, restored, "NGO restored successfully."));
});

export { createNGO, listNGOs, getNGOById, updateNGO, deleteNGO, restoreNGO };
