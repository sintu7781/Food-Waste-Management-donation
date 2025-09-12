import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  nodeEnv: z.enum(["development", "production", "test"]).default("development"),
  port: z.number().default(3000),
  accessTokenSecret: z.string().min(1),
  refreshTokenSecret: z.string().min(1),
  accessTokenExpiresIn: z.string().default("15m"),
  refreshTokenExpiresIn: z.string().default("30d"),
  clientUrl: z.url().default("http://localhost:3000"),
  supportEmail: z.email().default("support@yourdomain.com"),

  // Email configuration
  smtpHost: z.string().optional(),
  smtpPort: z.string().optional(),
  smtpUser: z.string().optional(),
  smtpPass: z.string().optional(),
  smtpSecure: z.string().optional(),
  etherealUser: z.string().optional(),
  etherealPass: z.string().optional(),
  emailFrom: z.email().default("noreply@yourdomain.com"),
  emailFromName: z.string().default("Your App Team"),
  appName: z.string().default("Your App"),
});

const env = envSchema.parse({
  nodeEnv: process.env.NODE_ENV,
  port: process.env.PORT,
  accessTokenSecret: process.env.ACCESS_TOKEN_SECRET,
  refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET,
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN,
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN,
  clientUrl: process.env.CLIENT_URL,
  supportEmail: process.env.SUPPORT_EMAIL,

  // Email
  smtpHost: process.env.SMTP_HOST,
  smtpPort: process.env.SMTP_PORT,
  smtpUser: process.env.SMTP_USER,
  smtpPass: process.env.SMTP_PASS,
  smtpSecure: process.env.SMTP_SECURE,
  etherealUser: process.env.ETHEREAL_USER,
  etherealPass: process.env.ETHEREAL_PASS,
  emailFrom: process.env.EMAIL_FROM,
  emailFromName: process.env.EMAIL_FROM_NAME,
  appName: process.env.APP_NAME,
});

export default env;
