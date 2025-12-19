/**
 * Custom error types for order execution
 */

export class OrderExecutionError extends Error {
  constructor(
    message: string,
    public readonly orderId: string,
    public readonly orderType: string,
    public readonly step: string,
    public readonly retryable: boolean = true
  ) {
    super(message);
    this.name = "OrderExecutionError";
  }
}

export class DEXRoutingError extends OrderExecutionError {
  constructor(orderId: string, orderType: string, message: string) {
    super(message, orderId, orderType, "routing", true);
    this.name = "DEXRoutingError";
  }
}

export class TransactionBuildError extends OrderExecutionError {
  constructor(orderId: string, orderType: string, message: string) {
    super(message, orderId, orderType, "building", true);
    this.name = "TransactionBuildError";
  }
}

export class TransactionSubmitError extends OrderExecutionError {
  constructor(orderId: string, orderType: string, message: string) {
    super(message, orderId, orderType, "submitted", true);
    this.name = "TransactionSubmitError";
  }
}

export class OrderValidationError extends OrderExecutionError {
  constructor(orderId: string, orderType: string, message: string) {
    super(message, orderId, orderType, "validation", false);
    this.name = "OrderValidationError";
  }
}

