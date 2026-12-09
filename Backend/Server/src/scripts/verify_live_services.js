import dotenv from "dotenv";
import mongoose from "mongoose";
import Redis from "ioredis";
import { QdrantClient } from "@qdrant/js-client-rest";
import OpenAI from "openai";

dotenv.config();

async function checkLiveServices() {
  console.log("=== STRICT SERVICE AUDIT & LIVE INTEGRATION TEST ===");

  const report = {
    mongodb: { status: "FAILED", details: null },
    redis: { status: "FAILED", details: null },
    qdrant: { status: "FAILED", details: null },
    groq: { status: "FAILED", details: null },
  };

  // 1. Test MongoDB
  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) throw new Error("MONGODB_URI missing in .env");
    const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
    report.mongodb.status = "SUCCESS";
    report.mongodb.details = `Connected to host: ${conn.connection.host}, database: ${conn.connection.name}`;
    await mongoose.disconnect();
  } catch (err) {
    report.mongodb.details = err.message;
  }

  // 2. Test Redis
  try {
    const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";
    const redis = new Redis(redisUrl, { connectTimeout: 3000, maxRetriesPerRequest: 1 });
    await redis.ping();
    report.redis.status = "SUCCESS";
    report.redis.details = `Redis server connected at ${redisUrl}`;
    redis.disconnect();
  } catch (err) {
    report.redis.details = err.message;
  }

  // 3. Test Qdrant Vector Database
  try {
    const qdrantUrl = process.env.QDRANT_URL || "http://localhost:6333";
    const client = new QdrantClient({ url: qdrantUrl, apiKey: process.env.QDRANT_API_KEY || undefined });
    const collections = await client.getCollections();
    report.qdrant.status = "SUCCESS";
    report.qdrant.details = `Connected to Qdrant at ${qdrantUrl}. Collections: ${collections.collections.map((c) => c.name).join(", ") || "None"}`;
  } catch (err) {
    report.qdrant.details = err.message;
  }

  // 4. Test Groq API Key and configured chat model
  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || /replace_with|your_|placeholder|invalid/i.test(apiKey)) {
      throw new Error("GROQ_API_KEY placeholder or unconfigured in .env");
    }
    const groq = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });
    const response = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: "Reply with OK only." }],
      max_tokens: 8,
    });
    if (!response.choices?.[0]?.message?.content) {
      throw new Error("Groq returned no chat completion");
    }
    report.groq.status = "SUCCESS";
    report.groq.details = "Groq API key and configured chat model verified.";
  } catch (err) {
    report.openai.details = err.message;
  }

  console.log("\n--- SERVICE AUDIT RESULTS ---");
  console.log("MongoDB: ", report.mongodb);
  console.log("Redis:   ", report.redis);
  console.log("Qdrant:  ", report.qdrant);
  console.log("Groq:    ", report.groq);
  console.log("===============================\n");
}

checkLiveServices();
