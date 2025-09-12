export interface UserRegisteredEvent {
  userId: string;
  email: string;
  username: string;
  fullName?: string | null;
  publicId: string;
}

export interface PasswordResetEvent {
  userId: string;
  email: string;
  resetToken: string;
  fullName?: string | null;
  username: string;
  publicId: string;
}

export interface AccountStatusEvent {
  userId: string;
  email: string;
  status: "ACTIVE" | "SUSPENDED" | "DELETED" | "PENDING";
  reason?: string;
  fullName?: string | null;
  username: string;
}

export interface TwoFactorEvent {
  userId: string;
  email: string;
  code: string;
  fullName?: string | null;
  username: string;
}

export interface EmailVerificationEvent {
  userId: string;
  email: string;
  verificationToken: string;
  fullName?: string | null;
  username: string;
}

export interface PasswordChangedEvent {
  userId: string;
  email: string;
  fullName?: string | null;
  username: string;
  timestamp: Date;
}

// Event Payload Types
export interface UserEventPayloads {
  "user.registered": UserRegisteredEvent;
  "user.password.reset.requested": PasswordResetEvent;
  "user.password.changed": PasswordChangedEvent;
  "user.account.status.changed": AccountStatusEvent;
  "user.twofactor.enabled": Omit<TwoFactorEvent, "code">;
  "user.twofactor.code.sent": TwoFactorEvent;
  "user.email.verification.sent": EmailVerificationEvent;
}

export interface BuiltInEventPayloads {
  error: Error;
  newListener: [string | symbol, (...args: any[]) => void];
  removeListener: [string | symbol, (...args: any[]) => void];
}

export type BuiltInEventName = keyof BuiltInEventPayloads;
export type AllEventName = UserEventName | BuiltInEventName;

// Event Names Type
export type UserEventName = keyof UserEventPayloads;

// Helper type for event emission
export type EventEmitterPayload<T extends UserEventName> = UserEventPayloads[T];
