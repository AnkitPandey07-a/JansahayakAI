import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  add: vi.fn(),
  queueName: "",
  queueOptions: null,
}));

vi.mock("bullmq", () => ({
  Queue: class {
    constructor(name, options) {
      mocks.queueName = name;
      mocks.queueOptions = options;
    }

    add(...args) {
      return mocks.add(...args);
    }
  },
}));

vi.mock("../src/config/redis.js", () => ({
  redisClient: { on: vi.fn() },
  isRedisConnected: true,
}));

import { addIngestionJob } from "../src/modules/ai/ingestion.queue.js";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.add.mockResolvedValue({ id: "document-id-v4" });
});

describe("document ingestion queue", () => {
  it("configures retry backoff and stable versioned job IDs", async () => {
    const result = await addIngestionJob({
      documentId: "document-id",
      version: 4,
    });

    expect(mocks.queueName).toBe("document-ingestion");
    expect(mocks.queueOptions.defaultJobOptions).toMatchObject({
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
    });
    expect(mocks.add).toHaveBeenCalledWith(
      "process-pdf-document",
      { documentId: "document-id", version: 4 },
      { jobId: "document-document-id-v4" }
    );
    expect(result).toEqual({ jobId: "document-id-v4", queueType: "BullMQ" });
  });
});
