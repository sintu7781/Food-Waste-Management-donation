import { PrismaClient, Prisma } from "@prisma/client";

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

type SoftDeleteModels = Extract<
  keyof PrismaArgsMap,
  "User" | "Donation" | "Food" | "NGO" | "Organization" | "Delivery"
>;

type SoftDeleteArgs<T extends SoftDeleteModels> = PrismaArgsMap[T];

function normalizeUserData(data: any) {
  if (typeof data.username === "string") {
    data.usernameLower = data.username.trim().toLowerCase();
  } else if (data.username && typeof data.username.set === "string") {
    data.usernameLower = data.username.set.trim().toLowerCase();
  }
  if (typeof data.email === "string") {
    data.emailLower = data.email.trim().toLowerCase();
  } else if (data.email && typeof data.email.set === "string") {
    data.emailLower = data.email.set.trim().toLowerCase();
  }
}

function extendSoftDelete<T extends SoftDeleteModels>(model: T) {
  type Args = SoftDeleteArgs<T>;
  const m = (prisma as any)[model.toLowerCase()];

  return {
    async findMany(args: Args["findMany"] = {} as any) {
      args.where = { ...(args.where ?? {}), deletedAt: null };
      return m.findMany(args);
    },

    async findFirst(args: Args["findFirst"] = {} as any) {
      args.where = { ...(args.where ?? {}), deletedAt: null };
      return m.findFirst(args);
    },
    async findUnique(
      args: Args["findUnique"] & { meta?: { includeDeleted?: boolean } }
    ) {
      if (!args.meta?.includeDeleted) {
        args.where = { deletedAt: null, ...(args.where ?? {}) };
      }
      return m.findUnique(args);
    },
    async delete(args: Args["delete"]) {
      return m.update({ where: args.where, data: { deletedAt: new Date() } });
    },
    async deleteMany(args: Args["deleteMany"]) {
      return m.updateMany({
        where: args.where,
        data: { deletedAt: new Date() },
      });
    },
    async update(args: Args["update"]) {
      const existing = await m.findUnique({ where: args.where });
      if (existing?.deletedAt)
        throw new Error(`Cannot update a soft-deleted ${model}`);

      if (model === "User") normalizeUserData(args.data);
      return m.update(args);
    },
    async updateMany(args: Args["updateMany"]) {
      args.where = { deletedAt: null, ...(args.where ?? {}) };
      return m.updateMany(args);
    },
    deleteHard(args: Args["delete"]) {
      return m.delete(args);
    },
    deleteManyHard(args: Args["deleteMany"]) {
      return m.deleteMany(args);
    },
    restore(where: Args["whereUnique"]) {
      return m.update({ where, data: { deletedAt: null } });
    },
    findUniqueWithDeleted(args: Args["findUnique"]) {
      return m.findUnique(args);
    },
    create(args: Args["create"]) {
      if (model === "User") {
        normalizeUserData(args.data);
        if ((args.data as any).deletedAt) {
          throw new Error("Cannot set deletedAt when creating a new User");
        }
      }
      return m.create(args);
    },
  };
}

export const db = {
  ...prisma,
  model: {
    user: extendSoftDelete("User"),
    donation: extendSoftDelete("Donation"),
    food: extendSoftDelete("Food"),
    ngo: extendSoftDelete("NGO"),
    organization: extendSoftDelete("Organization"),
    delivery: extendSoftDelete("Delivery"),

    notification: prisma.notification,
    auditLog: prisma.auditLog,
  },
};
