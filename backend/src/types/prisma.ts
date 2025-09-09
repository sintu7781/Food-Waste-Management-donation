export type PrismaStringInput =
  | string
  | { set?: string }
  | { create?: string }
  | { connect?: string }
  | undefined
  | null;

export interface UserCreateInput {
  username: PrismaStringInput;
  email: PrismaStringInput;
  passwordHash: string;
  phone?: PrismaStringInput;
  fullName?: PrismaStringInput;
  avatarUrl?: PrismaStringInput;
  twoFactorSecret?: PrismaStringInput;
  role?: string;
  status?: string;
  organizationId?: string;
}

export interface UserUpdateInput {
  username?: PrismaStringInput;
  email?: PrismaStringInput;
  phone?: PrismaStringInput;
  fullName?: PrismaStringInput;
  avatarUrl?: PrismaStringInput;
  twoFactorSecret?: PrismaStringInput;
  role?: string;
  status?: string;
  organizationId?: string;
}

export type SoftDeleteModel =
  | "User"
  | "RefreshToken"
  | "Donation"
  | "Food"
  | "NGO"
  | "Organization"
  | "Delivery";

export interface SoftDeleteOperations<T> {
  findMany(args?: any & { meta?: { includeDeleted?: boolean } }): Promise<T[]>;
  findFirst(
    args?: any & { meta?: { includeDeleted?: boolean } }
  ): Promise<T | null>;
  findUnique(
    args: any & { meta?: { includeDeleted?: boolean } }
  ): Promise<T | null>;
  aggregate(args: any & { meta?: { includeDeleted?: boolean } }): Promise<any>;
  groupBy(args: any & { meta?: { includeDeleted?: boolean } }): Promise<any>;
  count(args?: any & { meta?: { includeDeleted?: boolean } }): Promise<number>;

  delete(args: any): Promise<T>;
  deleteMany(args: any): Promise<{ count: number }>;
  update(args: any): Promise<T>;
  updateMany(args: any): Promise<{ count: number }>;

  deleteHard(args: any): Promise<T>;
  deleteManyHard(args: any): Promise<{ count: number }>;

  restore(where: any): Promise<T>;

  findUniqueWithDeleted(args: any): Promise<T | null>;
  findFirstWithDeleted(args: any): Promise<T | null>;
  findManyWithDeleted(args: any): Promise<T[]>;

  create(args: any): Promise<T>;
}
