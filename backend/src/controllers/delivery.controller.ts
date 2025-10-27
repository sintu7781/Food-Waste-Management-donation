import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { db } from "../lib/prisma";
import { ApiResponse } from "../utils/ApiResponse";
import { $Enums, Prisma } from "@prisma/client";
import { createNotification } from "./notification.controller";

const createDelivery = asyncHandler(async (req: Request, res: Response) => {
  const { donationId, assignedToId } = req.body;

  const user = req.user;

  if (!user) {
    throw new ApiError(401, "Unauthorized");
  }

  if (user.role !== "ADMIN" && user.role !== "NGO") {
    throw new ApiError(403, "Only admins or NGOs can create deliveries.");
  }

  const donation = await db.model.donation.findUnique({
    where: { id: donationId },
    include: { deliveries: true },
  });

  if (!donation) {
    throw new ApiError(404, "Donation not found or deleted");
  }

  if (donation.status !== "ACCEPTED" && user.role === "NGO") {
    throw new ApiError(
      400,
      "Deliveries can only be created for accepted donations."
    );
  }

  const delivery = await db.model.delivery.create({
    data: {
      donationId,
      assignedToId: assignedToId || null,
      status: "PENDING",
    },
  });

  await db.model.auditLog.create({
    data: {
      userId: user.id,
      action: `Created delivery ${delivery.id} for donation ${donationId}`,
    },
  });

  if (assignedToId)
    await createNotification(
      assignedToId,
      `You have been assigned a new delivery for donation ${donationId}.`
    );

  await createNotification(
    donation.donorId,
    `A delivery has been created for your donation ${donationId}.`
  );

  return res
    .status(201)
    .json(new ApiResponse(201, delivery, "Delivery created successfully."));
});

const assignDelivery = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { assignedToId } = req.body;
  const user = req.user;

  if (!user) {
    throw new ApiError(401, "Unauthorized");
  }

  if (user.role !== "ADMIN" && user.role !== "NGO") {
    throw new ApiError(403, "Only admins or NGOs can assign deliveries.");
  }

  const delivery = await db.model.delivery.findUnique({ where: { id } });

  if (!delivery) {
    throw new ApiError(404, "Delivery not found");
  }

  const assignee = await db.model.user.findUnique({
    where: { id: assignedToId },
  });

  if (!assignee) {
    throw new ApiError(404, "Assigned user not found.");
  }

  const updated = await db.model.delivery.update({
    where: { id },
    data: { assignedToId },
  });

  await db.model.auditLog.create({
    data: {
      userId: user.id,
      action: `Assigned delivery ${id} to user ${assignedToId}`,
    },
  });

  await createNotification(
    assignedToId,
    `You have been assigned delivery ${id}.`
  );

  return res
    .status(200)
    .json(new ApiResponse(200, updated, "Delivery assigned successfully"));
});

const updateDeliveryStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;
    const user = req.user;

    if (!user) {
      throw new ApiError(401, "Unauthorized");
    }

    if (!status) {
      throw new ApiError(400, "Status is required.");
    }

    const delivery = await db.model.delivery.findUnique({
      where: { id },
      include: {
        donation: { include: { donor: true, ngo: true } },
        assignedTo: true,
      },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found or deleted.");
    }

    const validTransitions: Record<
      $Enums.DeliveryStatus,
      $Enums.DeliveryStatus[]
    > = {
      PENDING: ["IN_TRANSIT", "FAILED"],
      IN_TRANSIT: ["DELIVERED", "FAILED"],
      DELIVERED: [],
      FAILED: [],
    };

    const newStatus = status as $Enums.DeliveryStatus;
    const currentStatus = delivery.status as $Enums.DeliveryStatus;

    if (!validTransitions[currentStatus].includes(newStatus)) {
      throw new ApiError(
        400,
        `Invalid status transition from ${currentStatus} to ${newStatus}.`
      );
    }

    if (
      newStatus === "IN_TRANSIT" &&
      user.role !== "ADMIN" &&
      user.role !== "NGO"
    ) {
      throw new ApiError(
        403,
        "Only admins or NGOs can mark delivery as IN_TRANSIT."
      );
    }

    if (
      newStatus === "DELIVERED" &&
      user.id !== delivery.assignedToId &&
      user.role !== "ADMIN"
    ) {
      throw new ApiError(
        403,
        "Only the assigned user or admin can mark as delivered."
      );
    }

    const updated = await db.model.delivery.update({
      where: { id },
      data: {
        status: newStatus,
        deliveredAt: newStatus === "DELIVERED" ? new Date() : null,
      },
    });

    if (newStatus === "IN_TRANSIT") {
      await createNotification(
        delivery.donation.donorId,
        `Your donation ${delivery.donationId} is now in transit.`
      );
    }

    if (newStatus === "DELIVERED") {
      const remaining = await db.model.delivery.count({
        where: {
          donationId: delivery.donationId,
          NOT: { status: "DELIVERED" },
        },
      });

      if (remaining === 0) {
        await db.model.donation.update({
          where: { id: delivery.donationId },
          data: { status: "COMPLETED" },
        });

        await createNotification(
          delivery.donation.donorId,
          `Your donation ${delivery.donationId} has been successfully completed.`
        );

        if (delivery.donation.ngoId) {
          await createNotification(
            delivery.donation.ngoId,
            `Donation ${delivery.donationId} has been successfully delivered.`
          );
        }
      }

      if (delivery.assignedToId) {
        await createNotification(
          delivery.assignedToId,
          `Delivery ${id} marked as DELIVERED.`
        );
      }
    }

    await db.model.auditLog.create({
      data: {
        userId: user.id,
        action: `Updated delivery ${id} to status ${newStatus}`,
      },
    });

    return res
      .status(200)
      .json(new ApiResponse(200, updated, `Delivery marked as ${newStatus}.`));
  }
);

const listDeliveries = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    limit = 10,
    status,
    includeDeleted = false,
  } = req.query as any;

  const skip = (Number(page) - 1) * Number(limit);

  const where: Prisma.DeliveryWhereInput = {
    deletedAt: includeDeleted ? undefined : null,
    status: status ? (status as $Enums.DeliveryStatus) : undefined,
  };

  if (req.user?.role === "NGO") {
    const ngo = await db.model.ngo.findFirst({
      where: { email: req.user.email },
      select: { id: true },
    });

    if (ngo) {
      where.donation = { ngoId: ngo.id };
    }
  } else if (req.user?.role === "DONOR") {
    where.donation = { donorId: req.user.id };
  } else {
    where.OR = [
      { assignedToId: req.user?.id },
      { assignedTo: { id: req.user?.id } },
    ];
  }

  const [deliveries, total] = await Promise.all([
    db.model.delivery.findMany({
      where,
      include: {
        assignedTo: { select: { id: true, username: true, email: true } },
        donation: {
          include: {
            donor: { select: { id: true, username: true } },
            ngo: { select: { id: true, name: true } },
          },
        },
      },
      skip,
      take: Number(limit),
      orderBy: { createdAt: "desc" },
    }),
    db.model.delivery.count({ where }),
  ]);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { deliveries, total, page: Number(page) },
        "Deliveries fetched successfully."
      )
    );
});

const getDeliveryById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const delivery = await db.model.delivery.findUnique({
    where: { id },
    include: {
      assignedTo: { select: { username: true, email: true } },
      donation: {
        include: {
          donor: { select: { username: true, email: true } },
          ngo: { select: { name: true } },
        },
      },
    },
  });

  if (!delivery || delivery.deletedAt) {
    throw new ApiError(404, "Delivery not found or deleted.");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, delivery, "Delivery fetched successfully"));
});

const deleteDelivery = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can delete deliveries.");
  }

  const delivery = await db.model.delivery.findUnique({ where: { id } });

  if (!delivery || delivery.deletedAt) {
    throw new ApiError(404, "Delivery not found or already deleted.");
  }

  await db.model.delivery.delete({ where: { id } });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Soft deleted delivery ${id}`,
    },
  });

  if (delivery.assignedToId) {
    await createNotification(
      delivery.assignedToId,
      `Delivery ${id} has been deleted by admin.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Delivery soft-deleted successfully."));
});

const restoreDelivery = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can restore deliveries.");
  }

  const delivery = await db.model.delivery.findUnique({ where: { id } });

  if (!delivery || !delivery.deletedAt) {
    throw new ApiError(404, "Delivery not found or not deleted.");
  }

  const restored = await db.model.delivery.restore({ where: { id } });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Restored delivery ${id}`,
    },
  });

  if (delivery.assignedToId) {
    await createNotification(
      delivery.assignedToId,
      `Delivery ${id} has been restored by admin.`
    );
  }

  return res
    .status(200)
    .json(new ApiResponse(200, restored, "Delivery restored successfully."));
});

export {
  createDelivery,
  assignDelivery,
  updateDeliveryStatus,
  listDeliveries,
  getDeliveryById,
  deleteDelivery,
  restoreDelivery,
};
