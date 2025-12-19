# PostgreSQL Database Setup

## Prerequisites

- PostgreSQL 12+ installed and running
- Database user with CREATE TABLE permissions

## Quick Setup

### 1. Create Database

```bash
# Connect to PostgreSQL as superuser
psql -U postgres

# Create database
CREATE DATABASE order_execution;

# Exit
\q
```

### 2. Run Schema Script

```bash
psql -U postgres -d order_execution -f setup-db.sql
```

Or manually run the SQL commands from `setup-db.sql`.

### 3. Configure Environment Variables

Create a `.env` file or set environment variables:

```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=order_execution
DB_USER=postgres
DB_PASSWORD=postgres
```

Or update `src/config/postgres.ts` with your database credentials.

## Schema Overview

### `orders` Table

Stores all order records with their execution status and results.

**Key Fields:**
- `id` (UUID) - Primary key, order ID
- `order_type` - market, limit, or sniper
- `token_in`, `token_out`, `amount` - Order parameters
- `status` - pending, routing, building, submitted, confirmed, failed
- `dex`, `tx_hash`, `executed_price` - Execution results
- `error_message`, `attempts` - Failure information
- `created_at`, `updated_at`, `completed_at` - Timestamps

### `order_failures` Table

Stores detailed failure records for post-mortem analysis.

**Key Fields:**
- `order_id` - Foreign key to orders table
- `attempt` - Retry attempt number
- `error_message`, `error_step` - Error details
- `retryable` - Whether the error was retryable
- `error_stack` - Full error stack trace
- `order_data` - JSONB snapshot of order data
- `occurred_at` - Timestamp of failure

## API Endpoints

### Get Order by ID
```
GET /api/orders/:orderId
```

### Get Order History
```
GET /api/orders?limit=50&offset=0&status=confirmed&orderType=market
```

**Query Parameters:**
- `limit` - Number of results (default: 50)
- `offset` - Pagination offset (default: 0)
- `status` - Filter by status (pending, confirmed, failed, etc.)
- `orderType` - Filter by order type (market, limit, sniper)
- `startDate` - Filter orders created after this date
- `endDate` - Filter orders created before this date

### Get Order Failures
```
GET /api/orders/:orderId/failures
```

## Example Queries

### Get recent successful orders
```sql
SELECT * FROM orders 
WHERE status = 'confirmed' 
ORDER BY created_at DESC 
LIMIT 10;
```

### Get orders with most retries
```sql
SELECT id, order_type, status, attempts, max_attempts, error_message
FROM orders 
WHERE attempts > 1 
ORDER BY attempts DESC;
```

### Get failure analysis
```sql
SELECT 
  error_step,
  COUNT(*) as failure_count,
  AVG(attempt) as avg_attempt
FROM order_failures
GROUP BY error_step
ORDER BY failure_count DESC;
```

## Notes

- The application will automatically create tables on startup if they don't exist
- Database operations are non-blocking - order execution continues even if DB writes fail
- All status updates are persisted in real-time
- Failure records are stored for post-mortem analysis

