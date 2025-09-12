import { z } from "zod";

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/),

  email: z
    .email()
    .transform((val) => val.trim())
    .refine((val) => val.length <= 254, {
      message: "Email must not exceed 254 characters",
    }),

  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{7,20}$/)
    .optional(),

  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/, "Must contain an uppercase letter")
    .regex(/[a-z]/, "Must contain a lowercase letter")
    .regex(/[0-9]/, "Must contain a number")
    .regex(/[^A-Za-z0-9]/, "Must contain a special character"),

  role: z.enum(["DONOR", "NGO", "ADMIN"]).optional(),
});

export const loginSchema = z.object({
  emailOrUsername: z.union([
    z.email(),
    z
      .string()
      .min(3)
      .max(32)
      .regex(/^[a-zA-Z0-9_]+$/),
  ]),

  password: z.string().min(8).max(128),
});

export const restoreAccountSchema = z.object({
  emailOrUsername: z.string().min(1, "Email or username is required"),
});

export const forgetPasswordSchema = z.object({
  emailOrUsername: z.email("Invalid email address").trim().toLowerCase(),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export type LoginInput = z.infer<typeof loginSchema>;

export type RestoreAccountInput = z.infer<typeof restoreAccountSchema>;
