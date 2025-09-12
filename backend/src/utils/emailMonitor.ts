import { EmailOptions } from "../services/email.service";
import { sendEmail } from "../services/email.service";

export interface AlertContext {
  service: string;
  severity: "low" | "medium" | "high" | "critical";
  timestamp: Date;
  additionalData?: Record<string, any>;
}

export class EmailMonitor {
  static async sendAdminAlert(error: Error, context: AlertContext) {
    try {
      await sendEmail({
        to: "admin@yourapp.com",
        subject: `🚨 ${context.severity.toUpperCase()} Alert: ${
          context.service
        }`,
        template: "admin-alert",
        context: {
          error: error.message,
          service: context.service,
          severity: context.severity,
          timestamp: context.timestamp.toISOString(),
          additionalData: context.additionalData || {},
        },
      });
    } catch (alertError) {
      console.error("Failed to send admin alert:", alertError);
    }
  }

  static async sendSystemNotification(
    message: string,
    subject: string = "System Notification"
  ) {
    try {
      await sendEmail({
        to: "notifications@yourapp.com",
        subject,
        template: "system-notification",
        context: { message, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      console.error("Failed to send system notification:", error);
    }
  }
}

// Wrap email sending with monitoring
export const sendEmailWithMonitoring = async (
  options: EmailOptions,
  context?: AlertContext
) => {
  try {
    await sendEmail(options);
  } catch (error) {
    // Send admin alert if email fails
    await EmailMonitor.sendAdminAlert(error as Error, {
      service: "Email Service",
      severity: "high",
      timestamp: new Date(),
      additionalData: {
        recipient: options.to,
        subject: options.subject,
        template: options.template,
      },
    });
    throw error;
  }
};
