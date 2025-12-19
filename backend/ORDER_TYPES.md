# Order Types Documentation

## Overview

The Order Execution Engine supports multiple order types. Currently, **Market Orders** are fully implemented. Limit and Sniper orders have placeholder implementations with clear extension guides.

## Supported Order Types

### 1. Market Order (✅ Implemented)

**Default order type** - Executes immediately at the best available price from DEX routing.

**Request Format:**
```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "orderType": "market"  // Optional, defaults to "market"
}
```

**Behavior:**
- Fetches quotes from both Raydium and Meteora
- Selects the best route (highest output after fees)
- Executes immediately
- Returns transaction hash and executed price

### 2. Limit Order (🚧 Extension Required)

**Status:** Placeholder implementation - requires price monitoring logic

**Request Format:**
```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "orderType": "limit",
  "limitPrice": 100.5  // Required: target price to execute at
}
```

**To Extend:**

1. **Price Monitoring:** Implement continuous price polling from DEXes
   ```typescript
   // In executeLimitOrder():
   // 1. Poll DEX prices periodically (every 1-5 seconds)
   // 2. Compare current price with limitPrice
   // 3. When condition is met (price >= limitPrice for buy, <= for sell), execute
   ```

2. **Order Expiration:** Add timeout logic
   ```typescript
   // Add expiration timestamp
   // Cancel order if not executed within time window
   ```

3. **Partial Fills:** Handle partial execution if needed
   ```typescript
   // Track executed amount vs total amount
   // Continue monitoring for remaining portion
   ```

4. **Storage:** Persist limit orders in database
   ```typescript
   // Store in PostgreSQL for recovery after server restart
   // Query active limit orders on startup
   ```

**See:** `src/modules/orders/order.service.ts` → `executeLimitOrder()`

### 3. Sniper Order (🚧 Extension Required)

**Status:** Placeholder implementation - requires launch detection logic

**Request Format:**
```json
{
  "tokenIn": "SOL",
  "targetToken": "NEW_TOKEN_ADDRESS",
  "amount": 1,
  "orderType": "sniper",
  "launchTime": 1234567890  // Optional: expected launch timestamp
}
```

**To Extend:**

1. **Launch Detection:** Monitor blockchain for new token launches
   ```typescript
   // In executeSniperOrder():
   // 1. Monitor Solana blockchain events for new token pairs
   // 2. Watch for targetToken appearing on DEX pools
   // 3. Detect when liquidity is added
   ```

2. **Immediate Execution:** Optimize for speed
   ```typescript
   // Use higher gas fees for priority
   // Pre-approve transactions
   // Use MEV protection if needed
   ```

3. **Race Condition Handling:** Protect against front-running
   ```typescript
   // Implement slippage protection
   // Use private transaction pools if available
   // Add maximum price limits
   ```

4. **Event Monitoring:** Use Solana webhooks or polling
   ```typescript
   // Subscribe to DEX events via WebSocket
   // Or poll pool creation events
   // Filter for targetToken address
   ```

**See:** `src/modules/orders/order.service.ts` → `executeSniperOrder()`

## Architecture

### Order Flow

```
POST /api/orders/execute
  ↓
Controller validates orderType
  ↓
Order queued with orderType
  ↓
Worker routes to executeOrder()
  ↓
executeOrder() dispatches to:
  - executeMarketOrder()  ✅
  - executeLimitOrder()  🚧
  - executeSniperOrder() 🚧
```

### Key Files

- **Type Definitions:** `src/modules/orders/order.types.ts`
- **Order Handlers:** `src/modules/orders/order.service.ts`
- **Controller:** `src/modules/orders/orders.controller.ts`
- **Worker:** `src/modules/queue/order.worker.ts`

## Adding a New Order Type

1. **Add to OrderType enum:**
   ```typescript
   // src/modules/orders/order.types.ts
   export type OrderType = "market" | "limit" | "sniper" | "your-new-type";
   ```

2. **Add handler function:**
   ```typescript
   // src/modules/orders/order.service.ts
   export async function executeYourNewType(data: OrderJobData): Promise<any> {
     // Implementation
   }
   ```

3. **Update router:**
   ```typescript
   // src/modules/orders/order.service.ts → executeOrder()
   switch (orderType) {
     case "your-new-type":
       return executeYourNewType(data);
   }
   ```

4. **Update validation:**
   ```typescript
   // src/modules/orders/orders.controller.ts
   // Add validation for new type's required fields
   ```

## Design Decision: Why Market Orders First?

Market orders are the most common and straightforward order type:
- **Immediate execution** - No waiting or monitoring needed
- **Simplest logic** - Just route and execute
- **Best for testing** - Validates core DEX routing functionality
- **Foundation for others** - Limit and Sniper orders can reuse market execution logic

The architecture is designed to be extensible - adding Limit or Sniper orders requires implementing the monitoring/detection logic, but the execution path can reuse the market order handler.

