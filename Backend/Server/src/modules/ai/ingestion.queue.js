import { Queue } from "bullmq";
import { redisClient, isRedisConnected } from "../../config/redis.js";
import { ApiError } from "../../utils/ApiError.js";

const isProduction = process.env.NODE_ENV === "production";
const QUEUE_NAME = "document-ingestion";

let ingestionQueue = null;

const initializeQueue = () => {
  if (!redisClient || !isRedisConnected || ingestionQueue) return;
  try {
    ingestionQueue = new Queue(QUEUE_NAME, {
      connection: redisClient,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });

    ingestionQueue.on("error", (err) => {
      console.warn(`[BullMQ] Queue connection warning: ${err.message}`);
    });

    console.log(`BullMQ Queue '${QUEUE_NAME}' initialized with Redis.`);
  } catch (err) {
    console.error(`BullMQ Queue initialization error: ${err.message}`);
  }
};

redisClient?.on("ready", initializeQueue);
initializeQueue();

/**
 * Enqueues a document ingestion task.
 * Falls back safely to direct asynchronous execution in dev if Redis is disconnected.
 */
export const addIngestionJob = async (jobData) => {
  if (isRedisConnected) {
    initializeQueue();
  }
  if (ingestionQueue && isRedisConnected) {
    try {
      const version = Number(jobData.version) || 1;
      const job = await ingestionQueue.add("process-pdf-document", jobData, {
        jobId: `document-${jobData.documentId}-v${version}`,
      });
      return { jobId: String(job.id), queueType: "BullMQ" };
    } catch (err) {
      console.warn(`[BullMQ] Failed to add job to queue (${err.message}). Using local execution fallback.`);
    }
  }

  if (isProduction) {
    throw new ApiError(503, "Document processing queue is unavailable.");
  }

  console.warn("Redis unavailable; processing document asynchronously in this development process.");
  // Safe development fallback: trigger async processor in setImmediate
  const version = Number(jobData.version) || 1;
  const mockJobId = `local-job-${jobData.documentId}-v${version}`;
  setImmediate(async () => {
    try {
      const { processDocumentTask } = await import("./ingestion.worker.js");
      await processDocumentTask(jobData);
    } catch (err) {
      console.error(`Local direct async ingestion job failed: ${err.message}`);
    }
  });

  return { jobId: mockJobId, queueType: "LocalAsync" };
};

export { ingestionQueue };
