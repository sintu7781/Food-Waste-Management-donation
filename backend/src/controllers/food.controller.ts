import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { db } from "../lib/prisma";
import { ApiResponse } from "../utils/ApiResponse";

const createFood = asyncHandler(async (req: Request, res: Response) => {
  const { name, description, quantity, unit, expiryDate, donationId } =
    req.body;

  if (!name || !quantity || !unit || !donationId) {
    throw new ApiError(
      400,
      "Name, quantity, unit and donationId are required."
    );
  }

  const donation = await db.model.donation.findUnique({
    where: { id: donationId },
    select: { id: true, deletedAt: true },
  });

  if (!donation || donation.deletedAt) {
    throw new ApiError(404, "Associated donation not found or deleted.");
  }

  const food = await db.model.food.create({
    data: {
      name,
      description,
      quantity: Number(quantity),
      unit,
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      donationId,
    },
    include: { donation: true },
  });

  return res
    .status(201)
    .json(new ApiResponse(201, food, "Food item created successfully."));
});

const getAllFoods = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = "1",
    limit = "10",
    search = "",
    includeDeleted = "false",
    sortBy = "createdAt",
    sortOrder = "desc",
  } = req.query as Record<string, string>;

  const skip = (Number(page) - 1) * Number(limit);

  const where: any = {
    ...(includeDeleted === "false" ? { deletedAt: null } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [foods, total] = await Promise.all([
    db.model.food.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { [sortBy]: sortOrder === "asc" ? "asc" : "desc" },
      include: {
        donation: {
          select: {
            id: true,
            status: true,
            ngo: { select: { id: true, name: true } },
            donor: { select: { id: true, username: true, email: true } },
          },
        },
      },
    }),
    db.model.food.count({ where }),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
        items: foods,
      },
      "Food items fetched successfully."
    )
  );
});

const getFoodById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const food = await db.model.food.findUnique({
    where: { id },
    include: {
      donation: {
        include: {
          donor: { select: { id: true, username: true, email: true } },
          ngo: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!food || food.deletedAt) {
    throw new ApiError(404, "Food not found.");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, food, "Food fetched successfully."));
});

const updateFood = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const { name, description, quantity, unit, expiryDate } = req.body;

  const food = await db.model.food.findUnique({
    where: { id },
  });

  if (!food || food.deletedAt) {
    throw new ApiError(404, "Food not found");
  }

  const updatedFood = await db.model.food.update({
    where: { id },
    data: {
      name: name ?? food.name,
      description: description ?? food.description,
      qunatity: quantity ?? food.quantity,
      unit: unit ?? food.unit,
      expiryDate: expiryDate ? new Date(expiryDate) : food.expiryDate,
    },
  });

  return res
    .status(200)
    .json(new ApiResponse(200, updatedFood, "Food updated successfully"));
});

const deleteFood = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  await db.model.food.delete({ where: { id } });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Food deleted successfully"));
});

export { createFood, getAllFoods, getFoodById, updateFood, deleteFood };
