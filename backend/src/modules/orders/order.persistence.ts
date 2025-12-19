/**
 * Order failure persistence for post-mortem analysis
 * 
 * NOTE: This file is kept for backward compatibility but now uses PostgreSQL.
 * See order.repository.ts for the actual implementation.
 * 
 * @deprecated Use order.repository.ts functions directly
 */

// Re-export from repository for backward compatibility
export { persistOrderFailure as persistFailure } from "./order.repository";
export { getOrderFailures as getFailureHistory } from "./order.repository";

// Legacy function - no longer needed with PostgreSQL
export function loadFailuresFromFile(): void {
  // No-op - PostgreSQL handles persistence automatically
  console.log("📂 Using PostgreSQL for failure persistence");
}

