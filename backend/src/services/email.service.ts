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
  private transporter?: nodemailer.Transporter;
  private templates: Map<string, handlebars.TemplateDelegate> = new Map();

  constructor() {
    this.registerHandlebarsHelpers();
    // Don't call initializeTransporter() here — constructor can't await async code
  }

  /** Initialize transporter safely */
  public async initialize(): Promise<void> {
    try {
      if (env.nodeEnv === "production") {
        if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
          throw new Error(
            "SMTP configuration missing for production environment"
          );
        }

        const port = env.smtpPort ? parseInt(env.smtpPort) : 587;
        const secure = env.smtpSecure === "true";

        this.transporter = nodemailer.createTransport({
          host: env.smtpHost,
          port,
          secure,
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
        // Development: use Ethereal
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

      try {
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
      } catch (fallbackError) {
        logger.error("❌ Fallback transporter also failed:", fallbackError);
      }
    }
  }

  private registerHandlebarsHelpers() {
    // Comparison helpers
    handlebars.registerHelper("eq", (a: any, b: any) => a === b);
    handlebars.registerHelper("neq", (a: any, b: any) => a !== b);
    handlebars.registerHelper("gt", (a: number, b: number) => a > b);
    handlebars.registerHelper("lt", (a: number, b: number) => a < b);
    handlebars.registerHelper("gte", (a: number, b: number) => a >= b);
    handlebars.registerHelper("lte", (a: number, b: number) => a <= b);

    // String helpers
    handlebars.registerHelper(
      "upper",
      (str: string) => str?.toUpperCase() || ""
    );
    handlebars.registerHelper(
      "lower",
      (str: string) => str?.toLowerCase() || ""
    );
    handlebars.registerHelper("capitalize", (str: string) =>
      str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : ""
    );

    // Array helpers
    handlebars.registerHelper(
      "each",
      function (this: any, context: any[], options: any) {
        if (!context || context.length === 0) return options.inverse(this);
        return context
          .map((item, index) =>
            options.fn({
              ...item,
              index,
              first: index === 0,
              last: index === context.length - 1,
            })
          )
          .join("");
      }
    );

    // Date helpers
    handlebars.registerHelper(
      "formatDate",
      (date: Date, format: string = "YYYY-MM-DD") => {
        if (!date) return "";
        const d = new Date(date);
        const replacements: Record<string, string> = {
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
        return condition ? options.fn(this) : options.inverse(this);
      }
    );

    handlebars.registerHelper(
      "unless",
      function (this: any, condition: any, options: any) {
        return !condition ? options.fn(this) : options.inverse(this);
      }
    );
  }

  private async loadTemplate(
    templateName: string
  ): Promise<handlebars.TemplateDelegate> {
    if (this.templates.has(templateName))
      return this.templates.get(templateName)!;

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
    if (!this.transporter) {
      logger.warn(
        "⚠️ Email transporter not initialized. Attempting fallback initialization..."
      );
      await this.initialize();
    }

    const {
      to,
      subject,
      template,
      context,
      from = env.emailFrom || "noreply@yourdomain.com",
    } = options;

    try {
      await this.verifyConnection();

      const templateFunction = await this.loadTemplate(template);
      const emailContext = {
        ...context,
        currentYear: new Date().getFullYear(),
        appName: env.appName || "Your App",
        supportEmail: env.supportEmail,
        subject,
        timestamp: new Date().toLocaleString(),
      };

      const html = templateFunction(emailContext);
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

      const info = await this.sendWithRetry(mailOptions);
      logger.info(`📧 Email sent to ${to} with message ID: ${info.messageId}`);

      if (env.nodeEnv !== "production") {
        const previewUrl = nodemailer.getTestMessageUrl(info);
        if (previewUrl) logger.info(`🔗 Preview URL: ${previewUrl}`);
      }
    } catch (error) {
      logger.error("❌ Failed to send email:", error);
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
        if (!this.transporter) throw new Error("Transporter not initialized");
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
    return html
      .replace(/<style[^>]*>.*?<\/style>/gs, "")
      .replace(/<script[^>]*>.*?<\/script>/gs, "")
      .replace(/<[^>]*>/g, "")
      .replace(/\n\s*\n/g, "\n")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  async verifyConnection(maxRetries: number = 3): Promise<void> {
    if (!this.transporter) throw new Error("Email transporter not initialized");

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

    const errorMessage =
      lastError?.message || "Email server connection failed for unknown reason";
    logger.error(errorMessage, lastError);
    throw new Error(errorMessage);
  }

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

  getConfigInfo(): string {
    if (env.nodeEnv === "production") {
      return `SMTP: ${env.smtpHost}:${env.smtpPort}, User: ${env.smtpUser}`;
    }
    return `Ethereal: test account, Preview URLs enabled`;
  }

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

  isConfigured(): boolean {
    if (env.nodeEnv === "production") {
      return !!(env.smtpHost && env.smtpUser && env.smtpPass);
    }
    return true;
  }

  getAvailableTemplates(): string[] {
    return Array.from(this.templates.keys());
  }
}

// ✅ Singleton instance
export const emailService = new EmailService();

// Helper utilities
export const sendEmail = async (options: EmailOptions): Promise<void> => {
  return emailService.sendEmail(options);
};

export const sendTestEmail = async (to?: string): Promise<void> => {
  return emailService.sendTestEmail(to);
};

export const getEmailServiceStatus = (): {
  configured: boolean;
  configInfo: string;
  availableTemplates: string[];
} => ({
  configured: emailService.isConfigured(),
  configInfo: emailService.getConfigInfo(),
  availableTemplates: emailService.getAvailableTemplates(),
});
