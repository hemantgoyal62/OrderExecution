import { Worker, Job } from "bullmq";
import { redis } from "../../config/redis";
import { log } from "../../utils/logger";
import { executeOrder } from "../orders/order.service";
import { OrderJobData } from "../orders/order.types";
import { persistOrderFailure, updateOrderStatus, getActiveOrders } from "../orders/order.repository";
import { OrderExecutionError } from "../orders/order.errors";
import { wsManager } from "../websocket/ws.manager";

export const orderWorker = new Worker(
  "order-queue",
  async (job: Job) => {
    const data = job.data as OrderJobData;
    const { orderId, orderType } = data;
    const attempt = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts || 3;

    // Validate required fields
    if (!orderId) {
      const error = new Error("Order ID is required but was missing from job data");
      log.error(`Job ${job.id} failed: ${error.message}`);
      throw error;
    }

    if (!orderType) {
      const error = new Error("Order type is required but was missing from job data");
      log.error(`Order ${orderId} failed: ${error.message}`);
      // Try to persist failure, but use a fallback orderId if persistOrderFailure fails
      try {
        await persistOrderFailure(
          orderId,
          error,
          data,
          attempt,
          maxAttempts,
          "validation",
          false
        );
      } catch (persistErr) {
        log.error(`Failed to persist failure for order ${orderId}: ${persistErr instanceof Error ? persistErr.message : String(persistErr)}`);
      }
      throw error;
    }

    log.info(
      `Processing order ${orderId} | type: ${orderType} | attempt ${attempt}/${maxAttempts}`
    );

    // Emit retry status if this is a retry
    if (attempt > 1) {
      const backoffOpts = typeof job.opts.backoff === 'object' ? job.opts.backoff : { delay: 1000 };
      const backoffDelay = backoffOpts.delay || 1000;
      const delayMs = Math.min(backoffDelay * Math.pow(2, attempt - 2), 30000); // Cap at 30s
      
      wsManager.send(orderId, {
        orderId,
        status: "pending",
        retry: {
          attempt,
          maxAttempts,
          delayMs: Math.round(delayMs)
        },
        message: `Retrying order (attempt ${attempt}/${maxAttempts})...`
      });
      
      log.info(
        `🔄 Retrying order ${orderId} | attempt ${attempt}/${maxAttempts} | delay: ${Math.round(delayMs)}ms`
      );
    }

    try {
      // Route to appropriate order handler based on orderType
      const result = await executeOrder(data);
      
      // Log success after retries
      if (attempt > 1) {
        log.info(`✅ Order ${orderId} succeeded on attempt ${attempt}`);
      }

      // Broadcast updated active orders list (order is now confirmed, so it will be removed from active list)
      // Note: executeOrder already broadcasts via emit(), but we do it here too to ensure it happens
      // after the function completes and database is fully updated
      try {
        const activeOrders = await getActiveOrders();
        wsManager.broadcastActiveOrders(activeOrders);
      } catch (err) {
        console.error("Failed to broadcast active orders:", err);
      }
      
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      const isRetryable = error instanceof OrderExecutionError ? error.retryable : true;
      
      log.error(
        `Order ${orderId} failed on attempt ${attempt}/${maxAttempts}: ${errorMessage}`
      );

      // Persist failure to PostgreSQL for post-mortem analysis
      const errorStep = error instanceof OrderExecutionError ? error.step : undefined;
      persistOrderFailure(
        orderId,
        error as Error,
        data,
        attempt,
        maxAttempts,
        errorStep,
        isRetryable
      ).catch(err => {
        log.error(`Failed to persist failure for order ${orderId}: ${err instanceof Error ? err.message : String(err)}`);
      });

      // Update order status in database (tracking retry attempts)
      updateOrderStatus(orderId, "pending", {
        attempts: attempt,
        errorMessage
      }).catch(err => {
        log.error(`Failed to update order ${orderId} status: ${err instanceof Error ? err.message : String(err)}`);
      });

      // Check if this was the final attempt
      if (attempt >= maxAttempts || !isRetryable) {
        // Final failure - emit failed status
        const failureReason = error instanceof OrderExecutionError
          ? `${error.step}: ${error.message}`
          : errorMessage;

        wsManager.send(orderId, {
          orderId,
          status: "failed",
          error: failureReason,
          attempts: attempt,
          maxAttempts,
          final: true,
          message: `Order failed after ${attempt} attempt(s). See failure logs for details.`
        });

        // Update order status to failed in database - await to ensure it's persisted before broadcasting
        try {
          await updateOrderStatus(orderId, "failed", {
            attempts: attempt,
            errorMessage: failureReason
          });

          // Broadcast updated active orders list (order is now failed, so it will be removed from active list)
          const activeOrders = await getActiveOrders();
          wsManager.broadcastActiveOrders(activeOrders);
        } catch (err) {
          log.error(`Failed to update order ${orderId} to failed status: ${err instanceof Error ? err.message : String(err)}`);
          // Still try to broadcast even if DB update failed
          try {
            const activeOrders = await getActiveOrders();
            wsManager.broadcastActiveOrders(activeOrders);
          } catch (broadcastErr) {
            console.error("Failed to broadcast active orders:", broadcastErr);
          }
        }

        log.error(
          `❌ Order ${orderId} failed permanently after ${attempt} attempt(s): ${failureReason}`
        );

        // Don't re-throw for non-retryable errors or final attempts
        // This prevents BullMQ from retrying again
        if (!isRetryable) {
          return {
            success: false,
            error: failureReason,
            retryable: false
          };
        }
      } else {
        // Will retry - emit retry status
        const nextAttempt = attempt + 1;
        const backoffOpts = typeof job.opts.backoff === 'object' ? job.opts.backoff : { delay: 1000 };
        const backoffDelay = backoffOpts.delay || 1000;
        const delayMs = Math.min(backoffDelay * Math.pow(2, attempt - 1), 30000);

        wsManager.send(orderId, {
          orderId,
          status: "pending",
          retry: {
            attempt: nextAttempt,
            maxAttempts,
            delayMs: Math.round(delayMs),
            error: errorMessage
          },
          message: `Order failed, retrying in ${Math.round(delayMs / 1000)}s (attempt ${nextAttempt}/${maxAttempts})...`
        });

        log.info(
          `⏳ Order ${orderId} will retry in ${Math.round(delayMs / 1000)}s (attempt ${nextAttempt}/${maxAttempts})`
        );
      }

      // Re-throw to trigger BullMQ retry logic
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 10,
    // Handle failed jobs
    removeOnComplete: {
      age: 3600, // Keep completed jobs for 1 hour
      count: 1000
    },
    removeOnFail: {
      age: 24 * 3600 // Keep failed jobs for 24 hours
    }
  }
);

// Log worker events
orderWorker.on("completed", (job) => {
  log.info(`✅ Job ${job?.id || 'unknown'} completed successfully`);
});

orderWorker.on("failed", (job) => {
  log.error(`❌ Job ${job?.id || 'unknown'} failed permanently`);
});

orderWorker.on("error", (err: Error) => {
  log.error(`❌ Worker error: ${err?.message || 'Unknown error'}`);
});

// Log worker initialization
log.info("✅ BullMQ Worker initialized and ready to process orders");
console.log("✅ Order Worker: Started and listening for jobs");