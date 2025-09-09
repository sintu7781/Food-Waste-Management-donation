import rateLimit from "express-rate-limit";

export const restorationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per window
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message:
        "Too many restoration status checks. Please try again in 15 minutes.",
      statusCode: 429,
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});
