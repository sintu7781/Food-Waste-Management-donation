import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { db } from "../lib/prisma";
import { ApiResponse } from "../utils/ApiResponse";
import { DonationStatus, Prisma } from "@prisma/client";
import { createNotification } from "./notification.controller";

const createDonation = asyncHandler(async (req: Request, res: Response) => {
  const { ngoId: providedNgoId, foods } = req.body;

  const user = req.user;

  if (!user?.id) {
    throw new ApiError(401, "Unauthorized: Missing user context.");
  }

  if (!Array.isArray(foods) || foods.length === 0) {
    throw new ApiError(400, "At least one food item is required for donation.");
  }

  let donorId: string | null = user.id;
  let ngoId: string | null = null;

  if (user.role === "NGO") {
    const ngoRecord = await db.model.ngo.findFirst({
      where: { email: user.email },
      select: { id: true },
    });

    if (!ngoRecord) {
      throw new ApiError(404, "NGO account not found.");
    }

    ngoId = ngoRecord.id;
  } else if (providedNgoId) {
    const ngoExists = await db.model.ngo.findUnique({
      where: { id: providedNgoId },
    });

    if (!ngoExists) {
      throw new ApiError(404, "Receiver NGO not found or deleted.");
    }

    ngoId = providedNgoId;
  }

  const donation = await db.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const newDonation = await tx.donation.create({
        data: {
          donorId,
          ngoId,
          status: "PENDING",
        },
      });

      await Promise.all(
        foods.map(async (food: any) => {
          await tx.food.create({
            data: {
              name: food.name,
              description: food.description ?? null,
              quantity: Number(food.quantity),
              unit: food.unit,
              expiryDate: food.expiryDate ? new Date(food.expiryDate) : null,
              donationId: newDonation.id,
            },
          });
        })
      );

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: `Created donation ${newDonation.id}`,
          meta: { foods: foods.length, role: user.role },
        },
      });

      return newDonation;
    }
  );

  await createNotification(
    donorId!,
    `Your donation ${donation.id} has been created and is pending approval.`
  );

  if (ngoId) {
    await createNotification(
      ngoId,
      `A new donation ${donation.id} has been made and is awaiting your review.`
    );
  }

  return res
    .status(201)
    .json(new ApiResponse(201, donation, "Donation created successfully"));
});

const getAllDonations = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = "1",
    limit = "10",
    status,
    includeDeleted = "false",
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query as Record<string, string>;

  const skip = (Number(page) - 1) * Number(limit);

  const where: Prisma.DonationWhereInput = {
    deletedAt: includeDeleted ? undefined : null,
    status: status ? (status as DonationStatus) : undefined,
  };

  if (req.user?.role === "DONOR") {
    where.donorId = req.user.id;
  } else if (req.user?.role === "NGO") {
    const ngo = await db.model.ngo.findFirst({
      where: { email: req.user.email },
      select: { id: true },
    });
    if (ngo) {
      where.ngoId = ngo.id;
    }
  }

  const [donations, total] = await Promise.all([
    db.model.donation.findMany({
      where,
      include: {
        donor: { select: { id: true, username: true, email: true } },
        ngo: { select: { id: true, name: true, email: true } },
        foods: true,
        deliveries: true,
      },
      skip,
      take: Number(limit),
      orderBy: { [sortBy]: sortOrder === "asc" ? "asc" : "desc" },
    }),
    db.model.donation.count({ where }),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
        items: donations,
      },
      "Donations fetched successfully."
    )
  );
});

const getDonationById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const donation = await db.model.donation.findUnique({
    where: { id },
    include: {
      donor: { select: { id: true, username: true, email: true } },
      ngo: { select: { id: true, name: true, email: true } },
      foods: true,
      deliveries: {
        include: {
          assignedTo: { select: { id: true, username: true, email: true } },
        },
      },
    },
  });

  if (!donation || donation.deletedAt) {
    throw new ApiError(404, "Donation not found.");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, donation, "Donation fetched successfully."));
});

const updateDonation = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const { status } = req.body;
  const user = req.user;

  if (!status) {
    throw new ApiError(400, "Status is required.");
  }

  const donation = await db.model.donation.findUnique({
    where: { id },
  });

  if (!donation || donation.deletedAt) {
    throw new ApiError(404, "Donation not found or deleted.");
  }

  const validTransitions: Record<DonationStatus, DonationStatus[]> = {
    PENDING: ["ACCEPTED", "REJECTED", "CANCELLED"],
    ACCEPTED: ["COMPLETED"],
    REJECTED: [],
    CANCELLED: [],
    COMPLETED: [],
  };

  const newStatus = req.body.status as DonationStatus;
  const currentStatus = donation.status as DonationStatus;

  if (!validTransitions[currentStatus].includes(newStatus)) {
    throw new ApiError(
      400,
      `Invalid status transition from ${currentStatus} to ${newStatus}`
    );
  }

  if (status === "ACCEPTED" || status === "REJECTED") {
    if (user?.role !== "NGO" && user?.role !== "ADMIN") {
      throw new ApiError(
        403,
        "Only NGOs or admin can accept/reject donations."
      );
    }
  }

  if (status === "CANCELLED") {
    if (user?.id !== donation.donorId && user?.role !== "ADMIN") {
      throw new ApiError(
        403,
        "Only the donor or admin can cancel this donation."
      );
    }
  }

  const updatedDonation = await db.model.donation.update({
    where: { id },
    data: {
      status: status ? status.toUpperCase() : donation.status,
    },
  });

  await db.model.auditLog.create({
    data: {
      userId: user?.id,
      action: `Updated donation ${id} to ${newStatus}`,
    },
  });

  if (status === "ACCEPTED") {
    await createNotification(
      donation.donorId,
      `Your donation ${id} has been accepted by ${donation.ngo?.name || "NGO"}.`
    );
  } else if (status === "REJECTED") {
    await createNotification(
      donation.donorId,
      `Your donation ${id} has been rejected by ${
        donation.ngo?.name || "the NGO"
      }.`
    );
  } else if (status === "CANCELLED") {
    if (donation.ngoId)
      await createNotification(
        donation.ngoId,
        `Donation ${id} has been cancelled by the donor.`
      );
  } else if (status === "COMPLETED") {
    await createNotification(
      donation.donorId,
      `Your donation ${id} has been marked as completed.`
    );
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, updatedDonation, "Donation updated successfully")
    );
});

const deleteDonation = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const donation = await db.model.donation.findUnique({ where: { id } });

  if (!donation || donation.deletedAt) {
    throw new ApiError(404, "Donation not found or already deleted.");
  }

  await db.model.donation.delete({
    where: { id },
  });

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Soft deleted donation ${id}`,
    },
  });

  await createNotification(
    donation.donorId,
    `Your donation ${id} has been deleted by admin.`
  );

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Donation deleted successfully"));
});

const restoreDontion = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  if (req.user?.role !== "ADMIN") {
    throw new ApiError(403, "Only admins can restore donations.");
  }

  const donation = await db.model.donation.findFirstWithDeleted({
    where: { id },
  });

  if (!donation) {
    throw new ApiError(404, "No donation found");
  }

  if (!donation.deletedAt) {
    throw new ApiError(400, "Donation is already active");
  }

  const restoreDonation = await db.model.donation.restore(id);

  await db.model.auditLog.create({
    data: {
      userId: req.user?.id,
      action: `Restored donation ${id}`,
    },
  });

  await createNotification(
    donation.donorId,
    `Your donation ${id} has been restored by admin.`
  );

  return res
    .status(200)
    .json(
      new ApiResponse(200, restoreDonation, "Donation restored successfully.")
    );
});

export {
  createDonation,
  getAllDonations,
  getDonationById,
  updateDonation,
  deleteDonation,
  restoreDontion,
};
