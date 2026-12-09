import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";

import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/user/user.routes.js";
import eligibilityRouter from "./modules/eligibility/eligibility.routes.js";
import schemeRoutes from "./modules/scheme/scheme.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";
import grievanceRoutes from "./modules/grievance/grievance.routes.js";

import errorHandler from "./middlewares/error.middleware.js";
import notFoundHandler from "./middlewares/notFound.middleware.js";
import { authRateLimiter } from "./middlewares/rateLimiter.middleware.js";
import mongoose from "mongoose";
import { isRedisConnected } from "./config/redis.js";
import { ApiError } from "./utils/ApiError.js";

const app = express();

// Global Middlewares
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new ApiError(403, "Origin is not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

// Swagger UI Documentation
try {
  const swaggerDocument = YAML.load(path.join(process.cwd(), "src", "config", "swagger.yaml"));
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
} catch (err) {
  console.warn(`Swagger documentation setup warning: ${err.message}`);
}

app.get("/health", (req, res) => {
  const dependencies = {
    mongodb: mongoose.connection.readyState === 1,
    redis: isRedisConnected,
  };
  const healthy = Object.values(dependencies).every(Boolean);
  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? "ok" : "degraded",
    dependencies,
  });
});

// API Routes
app.use("/api/v1/auth", authRateLimiter, authRoutes);
app.use("/api/v1/user", userRoutes);
app.use("/api/v1/schemes", schemeRoutes);
app.use("/api/v1/eligibility", eligibilityRouter);
app.use("/api/v1/ai", aiRoutes);
app.use("/api/v1/grievance", grievanceRoutes);

// 404 Route Not Found
app.use(notFoundHandler);

// Centralized Error Handler
app.use(errorHandler);

export default app;