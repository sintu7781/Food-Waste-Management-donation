import { sendEmail } from "../services/email.service";
import logger from "../utils/logger";
import { userEvents } from "../utils/eventEmitter";
import {
  UserRegisteredEvent,
  PasswordResetEvent,
  AccountStatusEvent,
  TwoFactorEvent,
  EmailVerificationEvent,
  PasswordChangedEvent,
  UserEventName,
} from "../types/userEvents";

// Constants for configuration
const CONFIG = {
  APP_URL: process.env.APP_URL || "https://yourapp.com",
  SUPPORT_EMAIL: process.env.SUPPORT_EMAIL || "support@yourapp.com",
  RESET_TOKEN_EXPIRY: "1 hour",
  VERIFICATION_TOKEN_EXPIRY: "24 hours",
  TWO_FACTOR_CODE_EXPIRY: "5 minutes",
} as const;

// Utility function for safe email sending with retries
const sendEmailSafely = async (
  to: string,
  subject: string,
  template: string,
  context: Record<string, any>,
  maxRetries = 2
): Promise<void> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await sendEmail({ to, subject, template, context });
      logger.info(`✅ Email sent to ${to}`);
      return;
    } catch (error) {
      logger.warn(
        `Attempt ${attempt}/${maxRetries} failed for email to ${to}:`,
        error
      );

      if (attempt === maxRetries) {
        throw error;
      }

      // Exponential backoff
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
};

// User Registered Event
userEvents.on("user.registered", async (event: UserRegisteredEvent) => {
  try {
    await sendEmailSafely(event.email, "Welcome to Our Platform!", "welcome", {
      name: event.fullName || event.username,
      loginLink: `${CONFIG.APP_URL}/login`,
      supportEmail: CONFIG.SUPPORT_EMAIL,
      userId: event.publicId,
    });
  } catch (error) {
    logger.error(`❌ Failed to send welcome email to ${event.email}:`, error);
  }
});

// Password Reset Requested Event
userEvents.on(
  "user.password.reset.requested",
  async (event: PasswordResetEvent) => {
    try {
      const resetUrl = `${CONFIG.APP_URL}/reset-password?token=${event.resetToken}&userId=${event.publicId}`;

      await sendEmailSafely(
        event.email,
        "Password Reset Request",
        "password-reset",
        {
          name: event.fullName || event.username,
          resetUrl,
          expiryTime: CONFIG.RESET_TOKEN_EXPIRY,
          supportEmail: CONFIG.SUPPORT_EMAIL,
          userId: event.publicId,
        }
      );
    } catch (error) {
      logger.error(
        `❌ Failed to send password reset email to ${event.email}:`,
        error
      );
    }
  }
);

// Password Changed Event
userEvents.on("user.password.changed", async (event: PasswordChangedEvent) => {
  try {
    await sendEmailSafely(
      event.email,
      "Password Changed Successfully",
      "password-changed",
      {
        name: event.fullName || event.username,
        supportEmail: CONFIG.SUPPORT_EMAIL,
        timestamp: event.timestamp.toISOString(),
        userId: event.userId,
      }
    );
  } catch (error) {
    logger.error(
      `❌ Failed to send password change notification to ${event.email}:`,
      error
    );
  }
});

// Account Status Changed Event
userEvents.on(
  "user.account.status.changed",
  async (event: AccountStatusEvent) => {
    try {
      await sendEmailSafely(
        event.email,
        `Account ${
          event.status.charAt(0).toUpperCase() +
          event.status.slice(1).toLowerCase()
        }`,
        "account-status",
        {
          name: event.fullName || event.username,
          status: event.status.toLowerCase(),
          reason: event.reason || "Contact support for details",
          supportEmail: CONFIG.SUPPORT_EMAIL,
          timestamp: new Date().toISOString(),
          userId: event.userId,
        }
      );
    } catch (error) {
      logger.error(
        `❌ Failed to send account status email to ${event.email}:`,
        error
      );
    }
  }
);

// Two-Factor Enabled Event
userEvents.on(
  "user.twofactor.enabled",
  async (event: Omit<TwoFactorEvent, "code">) => {
    try {
      await sendEmailSafely(
        event.email,
        "Two-Factor Authentication Enabled",
        "two-factor-enabled",
        {
          name: event.fullName || event.username,
          supportEmail: CONFIG.SUPPORT_EMAIL,
          timestamp: new Date().toISOString(),
          userId: event.userId,
        }
      );
    } catch (error) {
      logger.error(
        `❌ Failed to send 2FA enabled notification to ${event.email}:`,
        error
      );
    }
  }
);

// Two-Factor Code Sent Event
userEvents.on("user.twofactor.code.sent", async (event: TwoFactorEvent) => {
  try {
    await sendEmailSafely(
      event.email,
      "Your Two-Factor Authentication Code",
      "two-factor-code",
      {
        name: event.fullName || event.username,
        code: event.code,
        expiryTime: CONFIG.TWO_FACTOR_CODE_EXPIRY,
        supportEmail: CONFIG.SUPPORT_EMAIL,
        userId: event.userId,
      }
    );
  } catch (error) {
    logger.error(`❌ Failed to send 2FA code to ${event.email}:`, error);
  }
});

// Email Verification Sent Event
userEvents.on(
  "user.email.verification.sent",
  async (event: EmailVerificationEvent) => {
    try {
      const verificationUrl = `${CONFIG.APP_URL}/verify-email?token=${event.verificationToken}&userId=${event.userId}`;

      await sendEmailSafely(
        event.email,
        "Verify Your Email Address",
        "email-verification",
        {
          name: event.fullName || event.username,
          verificationUrl,
          expiryTime: CONFIG.VERIFICATION_TOKEN_EXPIRY,
          supportEmail: CONFIG.SUPPORT_EMAIL,
          userId: event.userId,
        }
      );
    } catch (error) {
      logger.error(
        `❌ Failed to send email verification to ${event.email}:`,
        error
      );
    }
  }
);

// Error handling for built-in events using the typed method
userEvents.onBuiltIn("error", (error: Error) => {
  logger.error("📛 Event emitter error:", error);
});

// Export the event emitter instance
export { userEvents };

// Helper functions for emitting events
export const emitUserEvent = {
  registered: (user: {
    id: string;
    email: string;
    username: string;
    fullName?: string | null;
    publicId: string;
  }) => {
    userEvents.emit("user.registered", {
      userId: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      publicId: user.publicId,
    });
  },

  passwordResetRequested: (user: {
    id: string;
    email: string;
    resetToken: string;
    fullName?: string | null;
    username: string;
    publicId: string;
  }) => {
    userEvents.emit("user.password.reset.requested", {
      userId: user.id,
      email: user.email,
      resetToken: user.resetToken,
      fullName: user.fullName,
      username: user.username,
      publicId: user.publicId,
    });
  },

  passwordChanged: (user: {
    id: string;
    email: string;
    fullName?: string | null;
    username: string;
  }) => {
    userEvents.emit("user.password.changed", {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      username: user.username,
      timestamp: new Date(),
    });
  },

  accountStatusChanged: (user: {
    id: string;
    email: string;
    status: string;
    reason?: string;
    fullName?: string | null;
    username: string;
  }) => {
    userEvents.emit("user.account.status.changed", {
      userId: user.id,
      email: user.email,
      status: user.status as "ACTIVE" | "SUSPENDED" | "DELETED" | "PENDING",
      reason: user.reason,
      fullName: user.fullName,
      username: user.username,
    });
  },

  twoFactorEnabled: (user: {
    id: string;
    email: string;
    fullName?: string | null;
    username: string;
  }) => {
    userEvents.emit("user.twofactor.enabled", {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      username: user.username,
    });
  },

  twoFactorCodeSent: (user: {
    id: string;
    email: string;
    code: string;
    fullName?: string | null;
    username: string;
  }) => {
    userEvents.emit("user.twofactor.code.sent", {
      userId: user.id,
      email: user.email,
      code: user.code,
      fullName: user.fullName,
      username: user.username,
    });
  },

  emailVerificationSent: (user: {
    id: string;
    email: string;
    verificationToken: string;
    fullName?: string | null;
    username: string;
  }) => {
    userEvents.emit("user.email.verification.sent", {
      userId: user.id,
      email: user.email,
      verificationToken: user.verificationToken,
      fullName: user.fullName,
      username: user.username,
    });
  },
};

// Utility to remove all listeners (for testing)
export const removeAllUserEventListeners = (): void => {
  const events: UserEventName[] = [
    "user.registered",
    "user.password.reset.requested",
    "user.password.changed",
    "user.account.status.changed",
    "user.twofactor.enabled",
    "user.twofactor.code.sent",
    "user.email.verification.sent",
  ];

  events.forEach((event) => {
    userEvents.removeAllListeners(event);
  });

  userEvents.removeAllListeners("error");
};

// Utility to get custom event listener counts
export const getCustomEventListenerCounts = (): Array<{
  event: UserEventName;
  listeners: number;
}> => {
  const events: UserEventName[] = [
    "user.registered",
    "user.password.reset.requested",
    "user.password.changed",
    "user.account.status.changed",
    "user.twofactor.enabled",
    "user.twofactor.code.sent",
    "user.email.verification.sent",
  ];

  return events.map((event) => ({
    event,
    listeners: userEvents.listenerCount(event),
  }));
};

// Utility to get built-in event listener counts
export const getBuiltInEventListenerCounts = (): Array<{
  event: string;
  listeners: number;
}> => {
  const builtInEvents = ["error"];

  return builtInEvents.map((event) => ({
    event,
    listeners: userEvents.listenerCount(event),
  }));
};

// Utility to get all event listener counts
export const getAllEventListenerCounts = (): Array<{
  event: string;
  listeners: number;
}> => {
  const customEvents = getCustomEventListenerCounts();
  const builtInEvents = getBuiltInEventListenerCounts();

  return [...customEvents, ...builtInEvents];
};

// Health check for event system (only checks custom events)
export const checkEventSystemHealth = (): {
  healthy: boolean;
  customEvents: Array<{ event: UserEventName; listeners: number }>;
  builtInEvents: Array<{ event: string; listeners: number }>;
} => {
  const customEvents = getCustomEventListenerCounts();
  const builtInEvents = getBuiltInEventListenerCounts();

  const healthy = customEvents.every(({ listeners }) => listeners > 0);

  return { healthy, customEvents, builtInEvents };
};
