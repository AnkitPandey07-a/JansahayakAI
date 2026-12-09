import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";
const isProduction = process.env.NODE_ENV === "production";

let redisClient = null;
let isRedisConnected = false;

try {
  redisClient = new Redis(REDIS_URL, {
    maxRetriesPerRequest: null,
    retryStrategy(times) {
      if (times > 3) {
        if (isProduction) {
          console.error("FATAL: Redis connection failed in Production environment.");
        } else {
          console.warn("Redis unavailable in Development. Falling back safely.");
        }
        return null; // Stop retrying
      }
      return Math.min(times * 100, 2000);
    },
    lazyConnect: true,
  });

  redisClient.on("connect", () => {
    isRedisConnected = true;
    console.log("Redis client connected successfully.");
  });

  redisClient.on("error", (err) => {
    isRedisConnected = false;
    if (isProduction) {
      console.error(`Redis Error (Production): ${err.message}`);
    } else {
      console.warn(`Redis Error (Development): ${err.message}`);
    }
  });

  // Attempt initial async connection
  redisClient.connect().catch((err) => {
    isRedisConnected = false;
    if (isProduction) {
      console.error(`Initial Redis connection failed in Production: ${err.message}`);
    } else {
      console.warn(`Redis connection failed in Development mode. Continuing with safe fallbacks.`);
    }
  });
} catch (error) {
  isRedisConnected = false;
  console.error(`Redis setup error: ${error.message}`);
}

export { redisClient, isRedisConnected };
export default redisClient;
