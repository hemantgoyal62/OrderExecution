import { pgPool } from "../../config/postgres";
import { OrderJobData, OrderStatus } from "./order.types";

export interface OrderRecord {
  id: string;
  order_type: string;
  token_in: string;
  token_out: string;
  amount: number;
  limit_price?: number;
  target_token?: string;
  status: string;
  created_at: Date;
  updated_at: Date;
  completed_at?: Date;
  dex?: string;
  tx_hash?: string;
  executed_price?: number;
  error_message?: string;
  attempts: number;
  max_attempts: number;
}

export interface OrderFailureRecord {
  id: number;
  order_id: string;
  attempt: number;
  max_attempts: number;
  error_message: string;
  error_step?: string;
  retryable: boolean;
  error_stack?: string;
  occurred_at: Date;
  order_data: any;
}

/**
 * Convert database row to OrderRecord with proper type conversions
 * PostgreSQL returns DECIMAL/NUMERIC as strings, so we need to convert them
 */
function mapRowToOrderRecord(row: any): OrderRecord {
  return {
    id: String(row.id),
    order_type: String(row.order_type),
    token_in: String(row.token_in),
    token_out: String(row.token_out),
    amount: typeof row.amount === 'string' ? parseFloat(row.amount) : (typeof row.amount === 'number' ? row.amount : 0),
    limit_price: row.limit_price ? (typeof row.limit_price === 'string' ? parseFloat(row.limit_price) : row.limit_price) : undefined,
    target_token: row.target_token ? String(row.target_token) : undefined,
    status: String(row.status),
    created_at: row.created_at instanceof Date ? row.created_at : new Date(row.created_at),
    updated_at: row.updated_at instanceof Date ? row.updated_at : new Date(row.updated_at),
    completed_at: row.completed_at ? (row.completed_at instanceof Date ? row.completed_at : new Date(row.completed_at)) : undefined,
    dex: row.dex ? String(row.dex) : undefined,
    tx_hash: row.tx_hash ? String(row.tx_hash) : undefined,
    executed_price: row.executed_price ? (typeof row.executed_price === 'string' ? parseFloat(row.executed_price) : row.executed_price) : undefined,
    error_message: row.error_message ? String(row.error_message) : undefined,
    attempts: typeof row.attempts === 'string' ? parseInt(row.attempts, 10) : (typeof row.attempts === 'number' ? row.attempts : 0),
    max_attempts: typeof row.max_attempts === 'string' ? parseInt(row.max_attempts, 10) : (typeof row.max_attempts === 'number' ? row.max_attempts : 3)
  };
}

/**
 * Convert database row to OrderFailureRecord with proper type conversions
 * PostgreSQL returns various types that need conversion
 */
function mapRowToOrderFailureRecord(row: any): OrderFailureRecord {
  return {
    id: typeof row.id === 'string' ? parseInt(row.id, 10) : (typeof row.id === 'number' ? row.id : 0),
    order_id: String(row.order_id),
    attempt: typeof row.attempt === 'string' ? parseInt(row.attempt, 10) : (typeof row.attempt === 'number' ? row.attempt : 0),
    max_attempts: typeof row.max_attempts === 'string' ? parseInt(row.max_attempts, 10) : (typeof row.max_attempts === 'number' ? row.max_attempts : 0),
    error_message: String(row.error_message),
    error_step: row.error_step ? String(row.error_step) : undefined,
    retryable: typeof row.retryable === 'boolean' ? row.retryable : (row.retryable === 't' || row.retryable === true || row.retryable === 1),
    error_stack: row.error_stack ? String(row.error_stack) : undefined,
    occurred_at: row.occurred_at instanceof Date ? row.occurred_at : new Date(row.occurred_at),
    order_data: row.order_data ? (typeof row.order_data === 'string' ? JSON.parse(row.order_data) : row.order_data) : null
  };
}

/**
 * Create a new order record
 */
export async function createOrder(data: OrderJobData): Promise<void> {
  const query = `
    INSERT INTO orders (
      id, order_type, token_in, token_out, amount,
      limit_price, target_token, status, attempts, max_attempts
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    ON CONFLICT (id) DO NOTHING
  `;

  await pgPool.query(query, [
    data.orderId,
    data.orderType || "market",
    data.tokenIn,
    data.tokenOut,
    data.amount,
    data.limitPrice || null,
    data.targetToken || null,
    "pending",
    1,
    3
  ]);
}

/**
 * Update order status
 */
export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  updates?: {
    dex?: string;
    txHash?: string;
    executedPrice?: number;
    errorMessage?: string;
    attempts?: number;
  }
): Promise<void> {
  const updateFields: string[] = ["status = $2", "updated_at = CURRENT_TIMESTAMP"];
  const values: any[] = [orderId, status];
  let paramIndex = 3;

  if (updates?.dex) {
    updateFields.push(`dex = $${paramIndex++}`);
    values.push(updates.dex);
  }

  if (updates?.txHash) {
    updateFields.push(`tx_hash = $${paramIndex++}`);
    values.push(updates.txHash);
  }

  if (updates?.executedPrice !== undefined) {
    updateFields.push(`executed_price = $${paramIndex++}`);
    values.push(updates.executedPrice);
  }

  if (updates?.errorMessage) {
    updateFields.push(`error_message = $${paramIndex++}`);
    values.push(updates.errorMessage);
  }

  if (updates?.attempts) {
    updateFields.push(`attempts = $${paramIndex++}`);
    values.push(updates.attempts);
  }

  if (status === "confirmed" || status === "failed") {
    updateFields.push("completed_at = CURRENT_TIMESTAMP");
  }

  const query = `UPDATE orders SET ${updateFields.join(", ")} WHERE id = $1`;

  await pgPool.query(query, values);
}

/**
 * Get order by ID
 */
export async function getOrderById(orderId: string): Promise<OrderRecord | null> {
  const query = `SELECT * FROM orders WHERE id = $1`;
  const result = await pgPool.query(query, [orderId]);

  if (result.rows.length === 0) {
    return null;
  }

  return mapRowToOrderRecord(result.rows[0]);
}

/**
 * Get order history with pagination
 */
export async function getOrderHistory(
  limit: number = 50,
  offset: number = 0,
  filters?: {
    status?: OrderStatus;
    orderType?: string;
    startDate?: Date;
    endDate?: Date;
  }
): Promise<{ orders: OrderRecord[]; total: number }> {
  const conditions: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (filters?.status) {
    conditions.push(`status = $${paramIndex++}`);
    values.push(filters.status);
  }

  if (filters?.orderType) {
    conditions.push(`order_type = $${paramIndex++}`);
    values.push(filters.orderType);
  }

  if (filters?.startDate) {
    conditions.push(`created_at >= $${paramIndex++}`);
    values.push(filters.startDate);
  }

  if (filters?.endDate) {
    conditions.push(`created_at <= $${paramIndex++}`);
    values.push(filters.endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  // Get total count
  const countQuery = `SELECT COUNT(*) FROM orders ${whereClause}`;
  const countResult = await pgPool.query(countQuery, values);
  const total = typeof countResult.rows[0].count === 'string' 
    ? parseInt(countResult.rows[0].count, 10) 
    : (typeof countResult.rows[0].count === 'number' ? countResult.rows[0].count : 0);

  // Get orders
  values.push(limit, offset);
  const query = `
    SELECT * FROM orders 
    ${whereClause}
    ORDER BY created_at DESC 
    LIMIT $${paramIndex++} OFFSET $${paramIndex++}
  `;

  const result = await pgPool.query(query, values);

  return {
    orders: result.rows.map(mapRowToOrderRecord),
    total
  };
}

/**
 * Persist order failure
 */
export async function persistOrderFailure(
  orderId: string | undefined,
  error: Error,
  orderData: OrderJobData | Partial<OrderJobData>,
  attempt: number,
  maxAttempts: number,
  errorStep?: string,
  retryable: boolean = true
): Promise<void> {
  // Validate orderId - if missing, log error but don't crash
  if (!orderId) {
    console.error("Cannot persist order failure: orderId is required but was undefined");
    console.error("Error:", error.message);
    console.error("Order data:", JSON.stringify(orderData, null, 2));
    return; // Early return to prevent database constraint violation
  }

  const query = `
    INSERT INTO order_failures (
      order_id, attempt, max_attempts, error_message,
      error_step, retryable, error_stack, order_data
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  `;

  await pgPool.query(query, [
    orderId,
    attempt,
    maxAttempts,
    error.message,
    errorStep || null,
    retryable,
    error.stack || null,
    JSON.stringify({
      tokenIn: orderData.tokenIn || "unknown",
      tokenOut: orderData.tokenOut || "unknown",
      amount: orderData.amount || 0,
      orderType: orderData.orderType || "unknown"
    })
  ]);
}

/**
 * Get failure history for an order
 */
export async function getOrderFailures(orderId: string): Promise<OrderFailureRecord[]> {
  const query = `
    SELECT * FROM order_failures 
    WHERE order_id = $1 
    ORDER BY occurred_at DESC
  `;

  const result = await pgPool.query(query, [orderId]);
  return result.rows.map(mapRowToOrderFailureRecord);
}

/**
 * Get all active orders (not completed or failed)
 */
export async function getActiveOrders(): Promise<OrderRecord[]> {
  const query = `
    SELECT * FROM orders 
    WHERE status NOT IN ('confirmed', 'failed')
    ORDER BY created_at DESC
  `;

  const result = await pgPool.query(query);
  return result.rows.map(mapRowToOrderRecord);
}

