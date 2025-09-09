import { UserRole, UserStatus } from "@prisma/client";

declare global {
  namespace Express {
    interface User {
      id: string;
      publicId: string;
      username: string;
      email: string;
      fullName?: string;
      avatarUrl?: string;
      role: UserRole;
      status: UserStatus;
      twoFactorEnabled: boolean;
    }

    interface Request {
      user?: User;
      startTime?: number;
      requestId?: string;
    }
  }
}

export {};
