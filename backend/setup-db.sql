-- PostgreSQL Database Setup Script
-- Run this script to create the database and schema

-- Create database (run as postgres user)
-- CREATE DATABASE order_execution;

-- Connect to the database and run the following:

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  order_type VARCHAR(20) NOT NULL,
  token_in VARCHAR(50) NOT NULL,
  token_out VARCHAR(50) NOT NULL,
  amount DECIMAL(20, 8) NOT NULL,
  limit_price DECIMAL(20, 8),
  target_token VARCHAR(50),
  status VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  dex VARCHAR(20),
  tx_hash VARCHAR(100),
  executed_price DECIMAL(20, 8),
  error_message TEXT,
  attempts INTEGER DEFAULT 1,
  max_attempts INTEGER DEFAULT 3
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_order_type ON orders(order_type);
CREATE INDEX IF NOT EXISTS idx_orders_token_in ON orders(token_in);
CREATE INDEX IF NOT EXISTS idx_orders_token_out ON orders(token_out);

-- Order failures table
CREATE TABLE IF NOT EXISTS order_failures (
  id SERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL,
  max_attempts INTEGER NOT NULL,
  error_message TEXT NOT NULL,
  error_step VARCHAR(50),
  retryable BOOLEAN DEFAULT true,
  error_stack TEXT,
  occurred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  order_data JSONB
);

-- Indexes for failures
CREATE INDEX IF NOT EXISTS idx_order_failures_order_id ON order_failures(order_id);
CREATE INDEX IF NOT EXISTS idx_order_failures_occurred_at ON order_failures(occurred_at);

-- Example queries:

-- Get recent orders
-- SELECT * FROM orders ORDER BY created_at DESC LIMIT 10;

-- Get failed orders
-- SELECT * FROM orders WHERE status = 'failed' ORDER BY created_at DESC;

-- Get order with failures
-- SELECT o.*, f.* 
-- FROM orders o 
-- LEFT JOIN order_failures f ON o.id = f.order_id 
-- WHERE o.id = 'your-order-id' 
-- ORDER BY f.occurred_at DESC;

