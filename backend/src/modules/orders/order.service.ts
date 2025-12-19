import { OrderJobData } from "./order.types";
import { MockDexRouter } from "../dex/mockDexRouter";
import { wsManager } from "../websocket/ws.manager";
import { log } from "../../utils/logger";
import {
  DEXRoutingError,
  TransactionBuildError,
  TransactionSubmitError
} from "./order.errors";
import { updateOrderStatus, getActiveOrders } from "./order.repository";

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const emit = async (orderId: string, status: string, data?: any) => {
  // Send WebSocket update to specific order client
  wsManager.send(orderId, {
    orderId,
    status,
    ...data
  });

  // For confirmed/failed orders, we need to await the DB update before broadcasting
  // to ensure the order is removed from active orders list
  const isFinalStatus = status === "confirmed" || status === "failed";
  
  if (isFinalStatus) {
    // Await database update to ensure status is persisted before broadcasting
    try {
      await updateOrderStatus(orderId, status as any, {
        dex: data?.dex,
        txHash: data?.txHash,
        executedPrice: data?.executedPrice,
        errorMessage: data?.error
      });
      
      // Now broadcast updated active orders list (order will be excluded from query)
      const activeOrders = await getActiveOrders();
      wsManager.broadcastActiveOrders(activeOrders);
    } catch (err) {
      log.error(`Failed to update order ${orderId} status in database: ${err instanceof Error ? err.message : String(err)}`);
      // Still try to broadcast even if DB update failed
      try {
        const activeOrders = await getActiveOrders();
        wsManager.broadcastActiveOrders(activeOrders);
      } catch (broadcastErr) {
        console.error("Failed to broadcast active orders:", broadcastErr);
      }
    }
  } else {
    // For intermediate statuses, update DB non-blocking and broadcast immediately
    updateOrderStatus(orderId, status as any, {
      dex: data?.dex,
      txHash: data?.txHash,
      executedPrice: data?.executedPrice,
      errorMessage: data?.error
    }).catch(err => {
      log.error(`Failed to update order ${orderId} status in database: ${err instanceof Error ? err.message : String(err)}`);
      // Don't block execution if DB update fails
    });

    // Broadcast active orders update to all active orders clients
    getActiveOrders()
      .then(activeOrders => {
        wsManager.broadcastActiveOrders(activeOrders);
      })
      .catch(err => {
        // Silently fail - don't block order execution
        console.error("Failed to broadcast active orders:", err);
      });
  }
};

/**
 * Market Order Handler
 * Executes immediately at the best available price from DEX routing
 */
export async function executeMarketOrder(data: OrderJobData): Promise<any> {
  const { orderId, tokenIn, tokenOut, amount } = data;

  // 1. pending
  await emit(orderId, "pending");
  log.info(`[MARKET] Order ${orderId} | status: pending`);
  await sleep(1000);

  // 2. routing – get quotes from both DEXes
  await emit(orderId, "routing");
  log.info(`[MARKET] Order ${orderId} | status: routing – fetching quotes`);

  const mockDexRouter = new MockDexRouter();
  
  // Simulate potential DEX routing failures (configurable via env, default: disabled)
  // Set SIMULATE_DEX_FAILURE_RATE=0.1 for 10% failure rate (testing)
  const failureRate = parseFloat(process.env.SIMULATE_DEX_FAILURE_RATE || "0");
  if (failureRate > 0 && Math.random() < failureRate) {
    throw new DEXRoutingError(
      orderId,
      "market",
      "Failed to fetch quotes from DEXes - network timeout"
    );
  }

  let best, raydium, meteora;
  try {
    const routeResult = await mockDexRouter.getBestRoute(
      tokenIn,
      tokenOut,
      amount
    );
    best = routeResult.best;
    raydium = routeResult.raydium;
    meteora = routeResult.meteora;
  } catch (error) {
    throw new DEXRoutingError(
      orderId,
      "market",
      `Failed to get best route: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }

  log.info(
    `[MARKET] Order ${orderId} | routing decision: ` +
      `Raydium (price=${raydium.price.toFixed(4)}, fee=${raydium.fee}) vs ` +
      `Meteora (price=${meteora.price.toFixed(4)}, fee=${meteora.fee}) ` +
      `→ chosen=${best.dex}`
  );

  // 3. building
  await emit(orderId, "building");
  log.info(`[MARKET] Order ${orderId} | status: building – creating transaction`);
  
  // Simulate potential transaction build failures (configurable via env, default: disabled)
  // Set SIMULATE_BUILD_FAILURE_RATE=0.05 for 5% failure rate (testing)
  const buildFailureRate = parseFloat(process.env.SIMULATE_BUILD_FAILURE_RATE || "0");
  if (buildFailureRate > 0 && Math.random() < buildFailureRate) {
    throw new TransactionBuildError(
      orderId,
      "market",
      "Failed to build transaction - insufficient liquidity"
    );
  }
  
  await sleep(1000);

  // 4. submitted – execute swap immediately
  await emit(orderId, "submitted");
  log.info(
    `[MARKET] Order ${orderId} | status: submitted – executing swap on ${best.dex}`
  );

  // Simulate potential transaction submission failures (configurable via env, default: disabled)
  // Set SIMULATE_SUBMIT_FAILURE_RATE=0.08 for 8% failure rate (testing)
  const submitFailureRate = parseFloat(process.env.SIMULATE_SUBMIT_FAILURE_RATE || "0");
  if (submitFailureRate > 0 && Math.random() < submitFailureRate) {
    throw new TransactionSubmitError(
      orderId,
      "market",
      `Transaction failed on ${best.dex} - network error`
    );
  }

  let result;
  try {
    result = await mockDexRouter.executeSwap(best.dex, {
      tokenIn,
      tokenOut,
      amount
    });
  } catch (error) {
    throw new TransactionSubmitError(
      orderId,
      "market",
      `Swap execution failed: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }

  // 5. confirmed
  await emit(orderId, "confirmed", {
    dex: result.dex,
    txHash: result.txHash,
    executedPrice: result.executedPrice
  });
  log.info(
    `[MARKET] Order ${orderId} | status: confirmed – ` +
      `txHash=${result.txHash}, dex=${result.dex}, executedPrice=${result.executedPrice.toFixed(4)}`
  );

  return {
    success: true,
    dex: result.dex,
    txHash: result.txHash,
    executedPrice: result.executedPrice
  };
}

/**
 * Limit Order Handler
 * Executes only when the target price is reached
 * 
 * TO EXTEND: Implement price monitoring logic here:
 * 1. Monitor DEX prices continuously
 * 2. When limitPrice is reached or better, execute as market order
 * 3. Add timeout/expiration logic
 * 4. Handle partial fills if needed
 */
export async function executeLimitOrder(data: OrderJobData): Promise<any> {
  const { orderId, tokenIn, tokenOut, amount, limitPrice } = data;

  if (!limitPrice) {
    throw new Error("limitPrice is required for limit orders");
  }

  await emit(orderId, "pending");
  log.info(`[LIMIT] Order ${orderId} | status: pending | limitPrice: ${limitPrice}`);

  // TODO: Implement price monitoring
  // 1. Poll DEX prices periodically
  // 2. Compare current price with limitPrice
  // 3. When condition is met, execute as market order
  // 4. Handle order expiration/cancellation

  await emit(orderId, "failed", {
    error: "Limit orders not yet implemented. See order.service.ts for extension guide."
  });
  log.error(`[LIMIT] Order ${orderId} | Limit orders require price monitoring - not implemented yet`);

  return {
    success: false,
    error: "Limit orders not yet implemented"
  };
}

/**
 * Sniper Order Handler
 * Executes on token launch/migration detection
 * 
 * TO EXTEND: Implement launch detection logic here:
 * 1. Monitor blockchain for new token launches
 * 2. Detect when targetToken appears on DEX
 * 3. Execute immediately upon detection
 * 4. Handle gas optimization for speed
 * 5. Add MEV protection if needed
 */
export async function executeSniperOrder(data: OrderJobData): Promise<any> {
  const { orderId, tokenIn, targetToken, amount, launchTime } = data;

  if (!targetToken) {
    throw new Error("targetToken is required for sniper orders");
  }

  await emit(orderId, "pending");
  log.info(`[SNIPER] Order ${orderId} | status: pending | targetToken: ${targetToken}`);

  // TODO: Implement launch detection
  // 1. Monitor blockchain events for new token pairs
  // 2. Detect when targetToken becomes available on DEX
  // 3. Execute immediately with optimized gas settings
  // 4. Handle race conditions and front-running protection

  await emit(orderId, "failed", {
    error: "Sniper orders not yet implemented. See order.service.ts for extension guide."
  });
  log.error(`[SNIPER] Order ${orderId} | Sniper orders require launch detection - not implemented yet`);

  return {
    success: false,
    error: "Sniper orders not yet implemented"
  };
}

/**
 * Main order execution router
 * Routes to the appropriate handler based on orderType
 */
export async function executeOrder(data: OrderJobData): Promise<any> {
  const { orderType } = data;

  switch (orderType) {
    case "market":
      return executeMarketOrder(data);
    case "limit":
      return executeLimitOrder(data);
    case "sniper":
      return executeSniperOrder(data);
    default:
      throw new Error(`Unknown order type: ${orderType}`);
  }
}

