import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type MiddlewareParams = {
  model?: string;
  action: string;
  args: any;
  dataPath: string[];
  runInTransaction: boolean;
};

type Middleware = (
  params: MiddlewareParams,
  next: (params: MiddlewareParams) => Promise<any>
) => Promise<any>;

prisma.$use((async (params, next) => {
  const data = params.args?.data as Record<string, unknown> | undefined;

  if (
    params.model === "User" ||
    params.action === "create" ||
    params.action === "update"
  ) {
    if (typeof data?.username === "string") {
      data.usernameLower = data.username.trim().toLowerCase();
    }

    if (typeof data?.email === "string") {
      data.emailLower = data.email.trim().toLowerCase();
    }
  }

  if (
    params.model === "User" &&
    params.action === "create" &&
    data?.deletedAt
  ) {
    throw new Error("Cannot set deletedAt when creating a new user");
  }

  return next(params);
}) as Middleware);

const SOFT_DELETE_MODELS = ["User", "Donation", "Food", "NGO"] as const;

export const db = prisma.$extend({
  query: Object.fromEntries(
    SOFT_DELETE_MODELS.map((model) => [
      model.toLowerCase(),
      {
        async findMany({ args, query }: any) {
          args.where = { deletedAt: null, ...(args.where ?? {}) };
          return query(args);
        },

        async findFirst({ args, query }: any) {
          args.where = { deletedAt: null, ...(args.where ?? {}) };
          return query(args);
        },

        async findUnique({ args, query }: any) {
          if (!(args as any).meta?.includeDeleted) {
            args.where = { deletedAt: null, ...(args.where ?? {}) };
          }
          return query(args);
        },

        async delete({ args }: any) {
          return (prisma as any)[model.toLowerCase()].update({
            where: args.where,
            data: { deletedAt: new Date() },
          });
        },

        async deleteMany({ args }: any) {
          return (prisma as any)[model.toLowerCase()].updateMany({
            where: args.where,
            data: { deletedAt: new Date() },
          });
        },

        async update({ args }: any) {
          const existing = await (prisma as any)[
            model.toLowerCase()
          ].findUnique({
            where: args.where,
          });

          if (existing?.deletedAt) {
            throw new Error(
              `Cannot update a soft-deleted ${model}. Restore it first.`
            );
          }

          return (prisma as any)[model.toLowerCase()].update(args);
        },

        async updateMany({ args }: any) {
          return (prisma as any)[model.toLowerCase()].updateMany({
            where: { deletedAt: null, ...(args.where ?? {}) },
            data: args.data,
          });
        },
      },
    ])
  ) as any,

  model: Object.fromEntries(
    SOFT_DELETE_MODELS.map((model) => [
      model.toLowerCase(),
      {
        findUniqueWithDeleted(args: any) {
          return (prisma as any)[model.toLowerCase()].findUnique(args);
        },

        deleteHard(args: any) {
          return (prisma as any)[model.toLowerCase()].delete(args);
        },

        deleteManyHard(args: any) {
          return (prisma as any)[model.toLowerCase()].deleteMany(args);
        },

        restore(where: Record<string, unknown>) {
          return (prisma as any)[model.toLowerCase()].update({
            where,
            data: { deletedAt: null },
          });
        },
      },
    ])
  ) as any,
});

export default prisma;
