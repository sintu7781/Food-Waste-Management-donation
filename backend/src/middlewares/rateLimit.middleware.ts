import rateLimit from "express-rate-limit";

export const restorationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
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

export const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message:
        "Too many password reset attempts. Please try again in 15 minutes.",
      statusCode: 429,
    },
  },
  skipSuccessfulRequests: true,
});

export const emailRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Max 5 emails per IP per 15 minutes
  message: 'Too many email requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: 'Email rate limit exceeded',
      retryAfter: '15 minutes'
    });
  }
});
});
