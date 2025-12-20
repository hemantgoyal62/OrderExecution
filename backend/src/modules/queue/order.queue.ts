import { Queue } from "bullmq";
import { redis } from "../../config/redis";

export const orderQueue = new Queue("order-queue", {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 1000
    }
  }
});

// Add event handlers for debugging
orderQueue.on("error", (error: Error) => {
  console.error("❌ BullMQ Queue Error:", error.message);
  console.error("Error details:", error);
});

// Verify queue is ready
orderQueue.getWaitingCount()
  .then((count) => {
    console.log(`✅ BullMQ Queue initialized - waiting jobs: ${count}`);
  })
  .catch((err) => {
    console.error("❌ BullMQ Queue initialization failed:", err instanceof Error ? err.message : String(err));
  });