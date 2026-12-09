import rateLimit from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redisClient, isRedisConnected } from "../config/redis.js";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Helper to build rate limiters using RedisStore if connected, or memory fallback in development.
 * Enforces strict production fail-safe rules.
 */
const createLimiter = ({ windowMs, max, message }) => {
  let store = undefined;

  if (isRedisConnected && redisClient) {
    try {
      store = new RedisStore({
        sendCommand: (...args) => redisClient.call(...args),
      });
    } catch (err) {
      console.error(`Failed to initialize RedisStore for RateLimiter: ${err.message}`);
    }
  }

  if (isProduction && !store) {
    return (req, res, next) => {
      if (!isRedisConnected || !redisClient) {
        return res.status(503).json({
          success: false,
          statusCode: 503,
          message: "Security rate limiting is temporarily unavailable.",
          errors: ["The service is unavailable while Redis is disconnected."],
        });
      }
      return next();
    };
  }

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store,
    handler: (req, res /*, next, options */) => {
      return res.status(429).json({
        success: false,
        statusCode: 429,
        message: message || "Too many requests. Please try again later.",
        errors: ["Rate limit exceeded. Please wait before making more requests."],
      });
    },
  });
};

// Auth endpoints limiter (10 requests per 15 min)
export const authRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 10 : 50,
  message: "Too many login/registration attempts. Please try again in 15 minutes.",
});

// AI & Chat endpoints limiter (20 requests per 15 min)
export const aiRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 20 : 50,
  message: "Too many AI assistant requests. Please wait a few minutes before asking more questions.",
});

// Document Upload endpoints limiter (10 requests per 15 min)
export const documentRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 10 : 50,
  message: "Document ingestion upload limit exceeded. Maximum 5 uploads per 15 minutes.",
});
