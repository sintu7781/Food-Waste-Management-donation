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
    aggregate: Prisma.UserAggregateArgs;
    groupBy: Prisma.UserGroupByArgs;
    count: Prisma.UserCountArgs;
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
    aggregate: Prisma.RefreshTokenAggregateArgs;
    groupBy: Prisma.RefreshTokenGroupByArgs;
    count: Prisma.RefreshTokenCountArgs;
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
    aggregate: Prisma.DonationAggregateArgs;
    groupBy: Prisma.DonationGroupByArgs;
    count: Prisma.DonationCountArgs;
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
    aggregate: Prisma.FoodAggregateArgs;
    groupBy: Prisma.FoodGroupByArgs;
    count: Prisma.FoodCountArgs;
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
    aggregate: Prisma.NGOAggregateArgs;
    groupBy: Prisma.NGOGroupByArgs;
    count: Prisma.NGOCountArgs;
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
    aggregate: Prisma.OrganizationAggregateArgs;
    groupBy: Prisma.OrganizationGroupByArgs;
    count: Prisma.OrganizationCountArgs;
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
    aggregate: Prisma.DeliveryAggregateArgs;
    groupBy: Prisma.DeliveryGroupByArgs;
    count: Prisma.DeliveryCountArgs;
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
    aggregate: Prisma.NotificationAggregateArgs;
    groupBy: Prisma.NotificationGroupByArgs;
    count: Prisma.NotificationCountArgs;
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
    aggregate: Prisma.AuditLogAggregateArgs;
    groupBy: Prisma.AuditLogGroupByArgs;
    count: Prisma.AuditLogCountArgs;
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
    async findMany(
      args: Args["findMany"] & {
        meta?: { includeDeleted?: boolean };
      } = {} as any
    ) {
      if (!args.meta?.includeDeleted) {
        args.where = { ...(args.where ?? {}), deletedAt: null };
      }
      return prismaModel.findMany(args);
    },

    async findFirst(
      args: Args["findFirst"] & {
        meta?: { includeDeleted?: boolean };
      } = {} as any
    ) {
      if (!args.meta?.includeDeleted) {
        args.where = { ...(args.where ?? {}), deletedAt: null };
      }
      return prismaModel.findFirst(args);
    },

    async findUnique(
      args: Args["findUnique"] & { meta?: { includeDeleted?: boolean } }
    ) {
      if (!args.meta?.includeDeleted) {
        args.where = { ...(args.where ?? {}), deletedAt: null };
      }
      return prismaModel.findUnique(args);
    },

    async aggregate(
      args: Args["aggregate"] & { meta?: { includeDeleted?: boolean } }
    ) {
      if (!args.meta?.includeDeleted) {
        if (!args.where) {
          args.where = { deletedAt: null };
        } else {
          args.where = { ...args.where, deletedAt: null };
        }
      }
      return prismaModel.aggregate(args);
    },

    async count(
      args:
        | (Args["count"] & { meta?: { includeDeleted?: boolean } })
        | undefined = undefined
    ) {
      const { meta, ...prismaArgs } = args as {
        meta?: { includeDeleted?: boolean };
        where?: any;
      };

      if (!meta?.includeDeleted) {
        if (!prismaArgs.where) {
          prismaArgs.where = { deletedAt: null };
        } else {
          prismaArgs.where = { ...prismaArgs.where, deletedAt: null };
        }
      }

      return prismaModel.count(prismaArgs);
    },

    async groupBy(args: any & { meta?: { includeDeleted?: boolean } }) {
      if (!args.meta?.includeDeleted) {
        if (!args.where) {
          args.where = { deletedAt: null };
        } else {
          args.where = { ...args.where, deletedAt: null };
        }
      }
      return prismaModel.groupBy(args);
    },

    async delete(args: Args["delete"]) {
      const scheduledDeleteAt = new Date();
      scheduledDeleteAt.setDate(scheduledDeleteAt.getDate() + 30);

      return prismaModel.update({
        where: args.where,
        data: {
          deletedAt: new Date(),
          scheduledDeleteAt,
          status: "DELETED",
        },
      });
    },

    async deleteMany(args: Args["deleteMany"]) {
      return prismaModel.updateMany({
        where: args.where,
        data: { deletedAt: new Date() },
      });
    },

    async update(args: Args["update"]) {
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
        data: {
          deletedAt: null,
          scheduledDeleteAt: null,
          restoredAt: new Date(),
          status: "ACTIVE",
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
        select: {
          publicId: true,
          username: true,
          email: true,
          fullName: true,
          avatarUrl: true,
          role: true,
          status: true,
          restoredAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    },

    findUniqueWithDeleted(args: Args["findUnique"]) {
      return prismaModel.findUnique(args);
    },

    findFirstWithDeleted(args: Args["findFirst"]) {
      return prismaModel.findFirst(args);
    },

    findManyWithDeleted(args: Args["findMany"]) {
      return prismaModel.findMany(args);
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
