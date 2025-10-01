import nodemailer from "nodemailer";
import handlebars from "handlebars";
import fs from "fs/promises";
import path from "path";
import logger from "../utils/logger";
import env from "../config/env";

export interface EmailOptions {
  to: string;
  subject: string;
  template: string;
  context: Record<string, any>;
  from?: string;
}

class EmailService {
  private transporter!: nodemailer.Transporter;
  private templates: Map<string, handlebars.TemplateDelegate> = new Map();

  constructor() {
    this.registerHandlebarsHelpers();
    this.initializeTransporter();
  }

  private registerHandlebarsHelpers() {
    // Comparison helpers
    handlebars.registerHelper("eq", function (a: any, b: any) {
      return a === b;
    });

    handlebars.registerHelper("neq", function (a: any, b: any) {
      return a !== b;
    });

    handlebars.registerHelper("gt", function (a: number, b: number) {
      return a > b;
    });

    handlebars.registerHelper("lt", function (a: number, b: number) {
      return a < b;
    });

    handlebars.registerHelper("gte", function (a: number, b: number) {
      return a >= b;
    });

    handlebars.registerHelper("lte", function (a: number, b: number) {
      return a <= b;
    });

    // String helpers
    handlebars.registerHelper("upper", function (str: string) {
      return str?.toUpperCase() || "";
    });

    handlebars.registerHelper("lower", function (str: string) {
      return str?.toLowerCase() || "";
    });

    handlebars.registerHelper("capitalize", function (str: string) {
      return str
        ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
        : "";
    });

    // Array helpers
    handlebars.registerHelper(
      "each",
      function (this: any, context: any[], options: any) {
        if (!context || context.length === 0) {
          return options.inverse(this);
        }
        return context
          .map((item, index) => {
            return options.fn({
              ...item,
              index: index,
              first: index === 0,
              last: index === context.length - 1,
            });
          })
          .join("");
      }
    );

    // Date helpers
    handlebars.registerHelper(
      "formatDate",
      function (date: Date, format: string = "YYYY-MM-DD") {
        if (!date) return "";

        const d = new Date(date);
        const replacements: { [key: string]: string } = {
          YYYY: d.getFullYear().toString(),
          MM: (d.getMonth() + 1).toString().padStart(2, "0"),
          DD: d.getDate().toString().padStart(2, "0"),
          HH: d.getHours().toString().padStart(2, "0"),
          mm: d.getMinutes().toString().padStart(2, "0"),
          ss: d.getSeconds().toString().padStart(2, "0"),
        };

        return format.replace(
          /YYYY|MM|DD|HH|mm|ss/g,
          (match) => replacements[match]
        );
      }
    );

    // Conditional helpers
    handlebars.registerHelper(
      "if",
      function (this: any, condition: any, options: any) {
        if (condition) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        }
      }
    );

    handlebars.registerHelper(
      "unless",
      function (this: any, condition: any, options: any) {
        if (!condition) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        }
      }
    );
  }

  private async initializeTransporter() {
    try {
      if (env.nodeEnv === "production") {
        if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
          throw new Error(
            "SMTP configuration missing for production environment"
          );
        }

        // Convert port to number and handle secure flag
        const port = env.smtpPort ? parseInt(env.smtpPort) : 587;
        const secure = env.smtpSecure === "true";

        this.transporter = nodemailer.createTransport({
          host: env.smtpHost,
          port: port,
          secure: secure,
          auth: {
            user: env.smtpUser,
            pass: env.smtpPass,
          },
          pool: true,
          maxConnections: 5,
          maxMessages: 100,
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 10000,
        });

        await this.transporter.verify();
        logger.info("✅ Production SMTP transporter initialized");
      } else {
        // Development: Use Ethereal email test account
        const testAccount = await nodemailer.createTestAccount();
        this.transporter = nodemailer.createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
        logger.info("✅ Ethereal test transporter initialized");
        logger.info(`👉 Preview emails at: https://ethereal.email`);
      }
    } catch (error) {
      logger.error(
        "❌ Failed to initialize SMTP transporter, falling back to Ethereal:",
        error
      );

      // Always fallback to Ethereal so dev server never crashes
      const testAccount = await nodemailer.createTestAccount();
      this.transporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });

      logger.info("✅ Fallback Ethereal transporter initialized");
    }
  }

  private async loadTemplate(
    templateName: string
  ): Promise<handlebars.TemplateDelegate> {
    if (this.templates.has(templateName)) {
      return this.templates.get(templateName)!;
    }

    try {
      const templatePath = path.join(
        __dirname,
        "../templates/emails",
        `${templateName}.hbs`
      );
      const templateContent = await fs.readFile(templatePath, "utf-8");
      const template = handlebars.compile(templateContent);

      this.templates.set(templateName, template);
      return template;
    } catch (error) {
      logger.error(`Failed to load email template ${templateName}:`, error);

      // Fallback to a simple text template if HTML template is not found
      const fallbackTemplate = handlebars.compile(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>{{subject}}</title>
            <style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }</style>
        </head>
        <body>
            <h2>{{title}}</h2>
            <p>{{message}}</p>
            {{#if supportEmail}}
            <p>If you need assistance, contact us at: {{supportEmail}}</p>
            {{/if}}
            <footer>
                <p>© {{currentYear}} {{appName}}</p>
            </footer>
        </body>
        </html>
      `);

      this.templates.set(templateName, fallbackTemplate);
      return fallbackTemplate;
    }
  }

  async sendEmail(options: EmailOptions): Promise<void> {
    const {
      to,
      subject,
      template,
      context,
      from = env.emailFrom || "noreply@yourdomain.com",
    } = options;

    try {
      // Verify connection before sending
      await this.verifyConnection();

      // Load and compile template
      const templateFunction = await this.loadTemplate(template);

      // Prepare context with default values
      const emailContext = {
        ...context,
        currentYear: new Date().getFullYear(),
        appName: env.appName || "Your App",
        supportEmail: env.supportEmail,
        subject: subject,
        timestamp: new Date().toLocaleString(),
      };

      const html = templateFunction(emailContext);

      // Prepare email message
      const mailOptions: nodemailer.SendMailOptions = {
        from: {
          name: env.emailFromName || "Your App Team",
          address: from,
        },
        to,
        subject,
        html,
        text: this.htmlToText(html),
      };

      // Send email with retry logic
      const info = await this.sendWithRetry(mailOptions);

      logger.info(`Email sent to ${to} with message ID: ${info.messageId}`);

      // In development, log Ethereal test URL
      if (env.nodeEnv !== "production" && info.response.includes("ethereal")) {
        const previewUrl = nodemailer.getTestMessageUrl(info);
        if (previewUrl) {
          logger.info(`Preview URL: ${previewUrl}`);
        }
      }
    } catch (error) {
      logger.error("Failed to send email:", error);
      throw new Error("Failed to send email");
    }
  }

  private async sendWithRetry(
    mailOptions: nodemailer.SendMailOptions,
    maxRetries: number = 3,
    retryDelay: number = 1000
  ): Promise<nodemailer.SentMessageInfo> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.transporter.sendMail(mailOptions);
      } catch (error) {
        lastError = error as Error;
        logger.warn(
          `Email send attempt ${attempt}/${maxRetries} failed:`,
          error
        );

        if (attempt < maxRetries) {
          const delay = retryDelay * attempt;
          logger.info(`Retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    throw (
      lastError || new Error("Failed to send email after all retry attempts")
    );
  }

  private htmlToText(html: string): string {
    // Simple HTML to text conversion
    return html
      .replace(/<style[^>]*>.*?<\/style>/gs, "") // Remove style tags
      .replace(/<script[^>]*>.*?<\/script>/gs, "") // Remove script tags
      .replace(/<[^>]*>/g, "") // Remove HTML tags
      .replace(/\n\s*\n/g, "\n") // Remove extra newlines
      .replace(/&nbsp;/g, " ") // Replace non-breaking spaces
      .replace(/&amp;/g, "&") // Replace HTML entities
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  async verifyConnection(maxRetries: number = 3): Promise<void> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.transporter.verify();
        logger.info("✅ Email server connection verified");
        return;
      } catch (error) {
        lastError = error as Error;
        logger.warn(
          `Connection verification attempt ${attempt}/${maxRetries} failed:`,
          error
        );

        if (attempt < maxRetries) {
          const delay = 1000 * attempt;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    const errorMessage = lastError
      ? `Email server connection failed after ${maxRetries} retries: ${lastError.message}`
      : "Email server connection failed for unknown reason";

    logger.error(errorMessage, lastError);
    throw new Error(errorMessage);
  }

  // Test email sending (for development/testing)
  async sendTestEmail(to: string = "test@example.com"): Promise<void> {
    try {
      await this.sendEmail({
        to,
        subject: "Test Email from Your App",
        template: "welcome",
        context: {
          name: "Test User",
          verificationLink: "https://yourapp.com/verify?token=test123",
        },
      });
      logger.info(`✅ Test email sent successfully to ${to}`);
    } catch (error) {
      logger.error("❌ Failed to send test email:", error);
      throw error;
    }
  }

  // Get email configuration info (for debugging)
  getConfigInfo(): string {
    if (env.nodeEnv === "production") {
      return `SMTP: ${env.smtpHost}:${env.smtpPort}, User: ${env.smtpUser}`;
    } else {
      return `Ethereal: test account, Preview URLs enabled`;
    }
  }

  // Graceful shutdown
  async close(): Promise<void> {
    try {
      if (this.transporter) {
        this.transporter.close();
        logger.info("✅ Email transporter closed gracefully");
      }
    } catch (error) {
      logger.error("❌ Error closing email transporter:", error);
    }
  }

  // Check if email service is configured
  isConfigured(): boolean {
    if (env.nodeEnv === "production") {
      return !!(env.smtpHost && env.smtpUser && env.smtpPass);
    }
    return true; // Always configured for development (Ethereal)
  }

  // Get available templates
  getAvailableTemplates(): string[] {
    return Array.from(this.templates.keys());
  }
}

// Create singleton instance
export const emailService = new EmailService();

// Utility function for direct usage
export const sendEmail = async (options: EmailOptions): Promise<void> => {
  return emailService.sendEmail(options);
};

// Utility function for sending test emails
export const sendTestEmail = async (to?: string): Promise<void> => {
  return emailService.sendTestEmail(to);
};

// Utility function to check email service status
export const getEmailServiceStatus = (): {
  configured: boolean;
  configInfo: string;
  availableTemplates: string[];
} => {
  return {
    configured: emailService.isConfigured(),
    configInfo: emailService.getConfigInfo(),
    availableTemplates: emailService.getAvailableTemplates(),
  };
};
