import { PrismaClient, Prisma } from "@prisma/client";
import { SoftDeleteModel, SoftDeleteOperations } from "../types/prisma";
import { UserValidationService } from "../services/user-validation.service";

export const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === "development"
      ? ["query", "info", "warn", "error"]
      : ["error"],
});

type PrismaArgsMap = {
  User: {
    findUnique: Prisma.UserFindUniqueArgs;
    findMany: Prisma.UserFindManyArgs;
    findFirst: Prisma.UserFindFirstArgs;
    create: Prisma.UserCreateArgs;
    update: Prisma.UserUpdateArgs;
    updateMany: Prisma.UserUpdateManyArgs;
    delete: Prisma.UserDeleteArgs;
    deleteMany: Prisma.UserDeleteManyArgs;
    whereUnique: Prisma.UserWhereUniqueInput;
  };
  RefreshToken: {
    findUnique: Prisma.RefreshTokenFindUniqueArgs;
    findMany: Prisma.RefreshTokenFindManyArgs;
    findFirst: Prisma.RefreshTokenFindFirstArgs;
    create: Prisma.RefreshTokenCreateArgs;
    update: Prisma.RefreshTokenUpdateArgs;
    updateMany: Prisma.RefreshTokenUpdateManyArgs;
    delete: Prisma.RefreshTokenDeleteArgs;
    deleteMany: Prisma.RefreshTokenDeleteManyArgs;
    whereUnique: Prisma.RefreshTokenWhereUniqueInput;
  };
  Donation: {
    findUnique: Prisma.DonationFindUniqueArgs;
    findMany: Prisma.DonationFindManyArgs;
    findFirst: Prisma.DonationFindFirstArgs;
    create: Prisma.DonationCreateArgs;
    update: Prisma.DonationUpdateArgs;
    updateMany: Prisma.DonationUpdateManyArgs;
    delete: Prisma.DonationDeleteArgs;
    deleteMany: Prisma.DonationDeleteManyArgs;
    whereUnique: Prisma.DonationWhereUniqueInput;
  };
  Food: {
    findUnique: Prisma.FoodFindUniqueArgs;
    findMany: Prisma.FoodFindManyArgs;
    findFirst: Prisma.FoodFindFirstArgs;
    create: Prisma.FoodCreateArgs;
    update: Prisma.FoodUpdateArgs;
    updateMany: Prisma.FoodUpdateManyArgs;
    delete: Prisma.FoodDeleteArgs;
    deleteMany: Prisma.FoodDeleteManyArgs;
    whereUnique: Prisma.FoodWhereUniqueInput;
  };
  NGO: {
    findUnique: Prisma.NGOFindUniqueArgs;
    findMany: Prisma.NGOFindManyArgs;
    findFirst: Prisma.NGOFindFirstArgs;
    create: Prisma.NGOCreateArgs;
    update: Prisma.NGOUpdateArgs;
    updateMany: Prisma.NGOUpdateManyArgs;
    delete: Prisma.NGODeleteArgs;
    deleteMany: Prisma.NGODeleteManyArgs;
    whereUnique: Prisma.NGOWhereUniqueInput;
  };
  Organization: {
    findUnique: Prisma.OrganizationFindUniqueArgs;
    findMany: Prisma.OrganizationFindManyArgs;
    findFirst: Prisma.OrganizationFindFirstArgs;
    create: Prisma.OrganizationCreateArgs;
    update: Prisma.OrganizationUpdateArgs;
    updateMany: Prisma.OrganizationUpdateManyArgs;
    delete: Prisma.OrganizationDeleteArgs;
    deleteMany: Prisma.OrganizationDeleteManyArgs;
    whereUnique: Prisma.OrganizationWhereUniqueInput;
  };
  Delivery: {
    findUnique: Prisma.DeliveryFindUniqueArgs;
    findMany: Prisma.DeliveryFindManyArgs;
    findFirst: Prisma.DeliveryFindFirstArgs;
    create: Prisma.DeliveryCreateArgs;
    update: Prisma.DeliveryUpdateArgs;
    updateMany: Prisma.DeliveryUpdateManyArgs;
    delete: Prisma.DeliveryDeleteArgs;
    deleteMany: Prisma.DeliveryDeleteManyArgs;
    whereUnique: Prisma.DeliveryWhereUniqueInput;
  };
  Notification: {
    findUnique: Prisma.NotificationFindUniqueArgs;
    findMany: Prisma.NotificationFindManyArgs;
    findFirst: Prisma.NotificationFindFirstArgs;
    create: Prisma.NotificationCreateArgs;
    update: Prisma.NotificationUpdateArgs;
    updateMany: Prisma.NotificationUpdateManyArgs;
    delete: Prisma.NotificationDeleteArgs;
    deleteMany: Prisma.NotificationDeleteManyArgs;
    whereUnique: Prisma.NotificationWhereUniqueInput;
  };
  AuditLog: {
    findUnique: Prisma.AuditLogFindUniqueArgs;
    findMany: Prisma.AuditLogFindManyArgs;
    findFirst: Prisma.AuditLogFindFirstArgs;
    create: Prisma.AuditLogCreateArgs;
    update: Prisma.AuditLogUpdateArgs;
    updateMany: Prisma.AuditLogUpdateManyArgs;
    delete: Prisma.AuditLogDeleteArgs;
    deleteMany: Prisma.AuditLogDeleteManyArgs;
    whereUnique: Prisma.AuditLogWhereUniqueInput;
  };
};

function normalizeUserData(data: any, isCreate: boolean = false): void {
  try {
    UserValidationService.validateAndTruncateAllFields(data);
  } catch (error: any) {
    console.error("User data normalization failed:", error, "Data:", data);
    throw new Error(`User validation failed: ${error.message}`);
  }
}

function extendSoftDelete<T extends SoftDeleteModel>(
  model: T
): SoftDeleteOperations<any> {
  type Args = PrismaArgsMap[T];
  const prismaModel = (prisma as any)[model.toLowerCase()];

  return {
    async findMany(args: Args["findMany"] = {} as any) {
      args.where = { ...(args.where ?? {}), deletedAt: null };
      return prismaModel.findMany(args);
    },

    async findFirst(args: Args["findFirst"] = {} as any) {
      args.where = { ...(args.where ?? {}), deletedAt: null };
      return prismaModel.findFirst(args);
    },

    async findUnique(
      args: Args["findUnique"] & { meta?: { includeDeleted?: boolean } }
    ) {
      if (!args.meta?.includeDeleted) {
        args.where = { deletedAt: null, ...(args.where ?? {}) };
      }
      return prismaModel.findUnique(args);
    },

    async delete(args: Args["delete"]) {
      return prismaModel.update({
        where: args.where,
        data: { deletedAt: new Date() },
      });
    },

    async deleteMany(args: Args["deleteMany"]) {
      return prismaModel.updateMany({
        where: args.where,
        data: { deletedAt: new Date() },
      });
    },

    async update(args: Args["update"]) {
      // Check if the record is soft-deleted
      const existing = await prismaModel.findUnique({
        where: args.where,
        select: { deletedAt: true },
      });

      if (existing?.deletedAt) {
        throw new Error(`Cannot update a soft-deleted ${model}`);
      }

      if (model === "User") {
        normalizeUserData(args.data, false);
      }

      return prismaModel.update(args);
    },

    async updateMany(args: Args["updateMany"]) {
      args.where = { deletedAt: null, ...(args.where ?? {}) };
      return prismaModel.updateMany(args);
    },

    deleteHard(args: Args["delete"]) {
      return prismaModel.delete(args);
    },

    deleteManyHard(args: Args["deleteMany"]) {
      return prismaModel.deleteMany(args);
    },

    restore(where: Args["whereUnique"]) {
      return prismaModel.update({
        where,
        data: { deletedAt: null },
      });
    },

    findUniqueWithDeleted(args: Args["findUnique"]) {
      return prismaModel.findUnique(args);
    },

    async create(args: Args["create"]) {
      if (model === "User") {
        normalizeUserData(args.data, true);

        if ((args.data as any).deletedAt) {
          throw new Error("Cannot set deletedAt when creating a new User");
        }
      }

      try {
        return await prismaModel.create(args);
      } catch (error: any) {
        console.error(`❌ Error creating ${model}:`, {
          model,
          data: JSON.stringify(
            args.data,
            (key, value) => {
              if (typeof value === "string" && value.length > 50) {
                return `${value.substring(0, 50)}... (length: ${value.length})`;
              }
              return value;
            },
            2
          ),
          error: error.message,
          stack: error.stack,
        });

        if (error.message.includes("too long for the column")) {
          Object.entries(args.data).forEach(([key, value]) => {
            if (typeof value === "string") {
              console.log(
                `Field ${key}: length ${value.length}, value: ${value.substring(
                  0,
                  100
                )}...`
              );
            }
          });
        }

        throw error;
      }
    },
  };
}

export const db = {
  ...prisma,

  model: {
    user: extendSoftDelete("User"),
    refreshToken: prisma.refreshToken,
    donation: extendSoftDelete("Donation"),
    food: extendSoftDelete("Food"),
    ngo: extendSoftDelete("NGO"),
    organization: extendSoftDelete("Organization"),
    delivery: extendSoftDelete("Delivery"),
    notification: prisma.notification,
    auditLog: prisma.auditLog,
  },

  $transaction: prisma.$transaction,
  $connect: prisma.$connect,
  $disconnect: prisma.$disconnect,
  $executeRaw: prisma.$executeRaw,
  $queryRaw: prisma.$queryRaw,
};

export default prisma;
