import { Pool } from "pg";

const getDbConfig = () => {
  // Railway/Render provide DATABASE_URL
  if (process.env.DATABASE_URL) {
    // Cloud databases (Render, Railway, etc.) require SSL
    // Check if it's a cloud database by looking for common patterns
    const isCloudDatabase = process.env.DATABASE_URL.includes('.render.com') || 
                           process.env.DATABASE_URL.includes('.railway.app') ||
                           process.env.DATABASE_URL.includes('amazonaws.com') ||
                           process.env.NODE_ENV === 'production';
    
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: isCloudDatabase ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    };
  }

  // Fallback to individual env vars
  return {
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432"),
    database: process.env.DB_NAME || "order_execution",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    max: 20, // Maximum number of clients in the pool
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  };
};

export const pgPool = new Pool(getDbConfig());

// Test connection on startup
pgPool.on("connect", () => {
  console.log("✅ PostgreSQL connected");
});

pgPool.on("error", (err) => {
  console.error("❌ PostgreSQL pool error:", err);
});

// Initialize database schema
export async function initializeDatabase(): Promise<void> {
  try {
    await pgPool.query(`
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

      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
      CREATE INDEX IF NOT EXISTS idx_orders_order_type ON orders(order_type);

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

      CREATE INDEX IF NOT EXISTS idx_order_failures_order_id ON order_failures(order_id);
      CREATE INDEX IF NOT EXISTS idx_order_failures_occurred_at ON order_failures(occurred_at);
    `);

    console.log("✅ Database schema initialized");
  } catch (error) {
    console.error("❌ Failed to initialize database:", error);
    throw error;
  }
}

