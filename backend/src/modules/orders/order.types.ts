export type OrderType = "market" | "limit" | "sniper";

export type OrderRequest = {
  tokenIn: string;
  tokenOut: string;
  amount: number;
  orderType?: OrderType; // Optional, defaults to "market"
  // Limit order specific fields
  limitPrice?: number; // Required for limit orders
  // Sniper order specific fields
  targetToken?: string; // Required for sniper orders
  launchTime?: number; // Optional timestamp for sniper orders
};

export type OrderStatus =
  | "pending"
  | "routing"
  | "building"
  | "submitted"
  | "confirmed"
  | "failed";

export type OrderJobData = {
  orderId: string;
  orderType: OrderType;
  tokenIn: string;
  tokenOut: string;
  amount: number;
  limitPrice?: number;
  targetToken?: string;
  launchTime?: number;
};