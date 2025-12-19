# Order Execution Engine

A full-stack cryptocurrency order execution system with real-time WebSocket updates, job queuing, PostgreSQL persistence, and a modern React-based UI.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [WebSocket Endpoints](#websocket-endpoints)
- [Order Types](#order-types)
- [Architecture](#architecture)
- [Development](#development)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

---

## 🎯 Overview

The Order Execution Engine is a comprehensive system for executing cryptocurrency orders with:
- **Multiple order types**: Market, Limit, and Sniper orders
- **Real-time monitoring**: WebSocket-based status streaming
- **Reliable execution**: Automatic retries with exponential backoff
- **Persistent storage**: PostgreSQL for order history and failure tracking
- **Modern UI**: React-based dashboard with real-time updates
- **File logging**: Automatic log file generation with date-based rotation

---

## ✨ Features

### Core Functionality
- ✅ **Market Orders** - Immediate execution at best available price
- 🚧 **Limit Orders** - Placeholder for price-monitored execution
- 🚧 **Sniper Orders** - Placeholder for launch detection execution
- 🔄 **Automatic Retries** - Configurable retry attempts with exponential backoff
- 📊 **Order History** - Filterable, paginated order history
- 🔍 **Failure Tracking** - Detailed failure logs for debugging

### Real-time Features
- ⚡ **WebSocket Status Streaming** - Real-time order status updates
- 📡 **Active Orders Stream** - Live dashboard of all active orders
- 🔔 **Status Notifications** - Automatic updates on status changes

### Data & Logging
- 💾 **PostgreSQL Persistence** - All orders and failures stored in database
- 📝 **File Logging** - Automatic log files in `backend/logs/order_execution_YYYY-MM-DD.log`
- 📈 **Order Analytics** - Query orders by status, type, date range

### User Interface
- 🎨 **Modern Dashboard** - Create and monitor orders in real-time
- 📋 **Active Orders List** - Live view of all pending orders
- 📊 **Order History** - Filterable table with pagination
- 🔍 **Order Details** - Detailed view with failure history
- 📱 **Responsive Design** - Mobile-friendly interface

---

## 📁 Project Structure

```
order-execution-engine/
├── backend/                    # Backend API Server
│   ├── src/                   # TypeScript source code
│   │   ├── app.ts             # Fastify app setup & configuration
│   │   ├── server.ts          # Server entry point
│   │   ├── config/            # Configuration modules
│   │   │   ├── postgres.ts   # PostgreSQL connection pool
│   │   │   └── redis.ts      # Redis connection for BullMQ
│   │   ├── modules/
│   │   │   ├── orders/        # Order management module
│   │   │   │   ├── orders.controller.ts    # HTTP/WebSocket endpoints
│   │   │   │   ├── order.service.ts        # Order execution logic
│   │   │   │   ├── order.repository.ts     # Database operations
│   │   │   │   ├── order.types.ts          # TypeScript types
│   │   │   │   ├── order.errors.ts         # Custom error classes
│   │   │   │   └── order.persistence.ts     # Legacy compatibility
│   │   │   ├── queue/         # Job queue module
│   │   │   │   ├── order.queue.ts          # BullMQ queue definition
│   │   │   │   └── order.worker.ts         # Background job processor
│   │   │   ├── websocket/     # WebSocket management
│   │   │   │   └── ws.manager.ts           # Connection manager
│   │   │   └── dex/           # DEX integration
│   │   │       └── mockDexRouter.ts        # Mock DEX router
│   │   └── utils/              # Utility functions
│   │       └── logger.ts      # File-based logger
│   ├── dist/                  # Compiled JavaScript (generated)
│   ├── logs/                  # Log files (generated)
│   │   └── order_execution_YYYY-MM-DD.log
│   ├── setup-db.sql           # Database schema
│   ├── package.json           # Backend dependencies
│   └── tsconfig.json          # TypeScript configuration
│
├── frontend/                   # Frontend React Application
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── Layout.tsx            # Navigation layout
│   │   │   ├── OrderForm.tsx         # Order creation form
│   │   │   ├── OrderStatus.tsx       # Order status display
│   │   │   └── ActiveOrders.tsx      # Active orders list
│   │   ├── pages/             # Page components
│   │   │   ├── Dashboard.tsx         # Main dashboard
│   │   │   ├── OrderHistory.tsx      # Order history page
│   │   │   └── OrderDetails.tsx      # Order details page
│   │   ├── services/          # API and WebSocket clients
│   │   │   ├── api.ts                # REST API client
│   │   │   └── websocket.ts          # WebSocket service
│   │   ├── App.tsx            # Main app with routing
│   │   └── main.tsx           # Entry point
│   ├── package.json           # Frontend dependencies
│   └── vite.config.ts         # Vite configuration
│
└── README.md                   # This file
```

---

## 🔧 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 18+ and npm
- **PostgreSQL** 12+ (for database)
- **Redis** 6+ (for job queue)

### Installation Commands

**macOS (using Homebrew):**
```bash
brew install node postgresql redis
brew services start postgresql
brew services start redis
```

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install nodejs npm postgresql redis-server
sudo systemctl start postgresql
sudo systemctl start redis
```

**Windows:**
- Download Node.js from [nodejs.org](https://nodejs.org/)
- Download PostgreSQL from [postgresql.org](https://www.postgresql.org/download/)
- Download Redis from [redis.io](https://redis.io/download) or use WSL

---

## 📦 Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd order-execution-engine
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

This installs:
- `fastify` - HTTP server framework
- `@fastify/websocket` - WebSocket support
- `@fastify/cors` - CORS middleware
- `bullmq` - Job queue system
- `ioredis` - Redis client
- `pg` - PostgreSQL client
- `uuid` - UUID generation
- `ws` - WebSocket library
- `typescript` - TypeScript compiler

### 3. Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

This installs:
- `react` & `react-dom` - React framework
- `react-router-dom` - Client-side routing
- `vite` - Build tool and dev server
- `tailwindcss` - CSS framework
- `typescript` - TypeScript support

### 4. Set Up Database

**Create PostgreSQL Database:**
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE order_execution;

# Exit
\q
```

**Run Schema Setup:**
```bash
cd backend
psql -U postgres -d order_execution -f setup-db.sql
```

Or see `backend/DATABASE_SETUP.md` for detailed instructions.

---

## ⚙️ Configuration

### Backend Configuration

**Database Configuration** (`backend/src/config/postgres.ts`):
```typescript
export const pgPool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432"),
  database: process.env.DB_NAME || "order_execution",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
});
```

**Redis Configuration** (`backend/src/config/redis.ts`):
```typescript
export const redis = new Redis({
  host: "127.0.0.1",
  port: 6379,
  maxRetriesPerRequest: null  // Required by BullMQ
});
```

**Environment Variables** (optional):
```bash
# Create .env file in backend/
DB_HOST=localhost
DB_PORT=5432
DB_NAME=order_execution
DB_USER=postgres
DB_PASSWORD=postgres

# Optional: Enable simulated failures for testing
SIMULATE_DEX_FAILURE_RATE=0.1      # 10% DEX routing failures
SIMULATE_BUILD_FAILURE_RATE=0.05   # 5% transaction build failures
SIMULATE_SUBMIT_FAILURE_RATE=0.08  # 8% transaction submission failures
```

### Frontend Configuration

**API URL** (`frontend/src/services/api.ts`):
- Default: `http://localhost:3000/api`
- Can be overridden with `VITE_API_URL` environment variable

**WebSocket URL**:
- Development: Direct connection to `ws://localhost:3000`
- Production: Uses same host as frontend

---

## 🚀 Running the Application

### Development Mode

**Terminal 1 - Start Redis:**
```bash
redis-server
```

**Terminal 2 - Start Backend:**
```bash
cd backend
npm run dev
```

The backend will:
- Start on `http://localhost:3000`
- Auto-reload on file changes
- Create logs directory automatically
- Initialize database schema if needed

**Terminal 3 - Start Frontend:**
```bash
cd frontend
npm run dev
```

The frontend will:
- Start on `http://localhost:5173`
- Proxy API requests to backend
- Hot-reload on file changes

### Access the Application

- **Frontend Dashboard**: http://localhost:5173
- **Backend API**: http://localhost:3000
- **API Info**: http://localhost:3000/ (shows API endpoints)
- **WebSocket**: ws://localhost:3000

---

## 📡 API Documentation

### REST Endpoints

#### Create Order
```http
POST /api/orders/execute
Content-Type: application/json

{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "orderType": "market"  // Optional: "market" | "limit" | "sniper"
}
```

**Response:**
```json
{
  "orderId": "abc-123-def-456",
  "status": "pending",
  "wsUrl": "ws://localhost:3000/api/orders/status/abc-123-def-456"
}
```

#### Get Order by ID
```http
GET /api/orders/:orderId
```

**Response:**
```json
{
  "id": "abc-123-def-456",
  "order_type": "market",
  "token_in": "SOL",
  "token_out": "USDC",
  "amount": 1,
  "status": "confirmed",
  "dex": "raydium",
  "tx_hash": "0x1234...",
  "executed_price": 98.5,
  "created_at": "2025-12-19T13:19:54.093Z",
  ...
}
```

#### Get Order History
```http
GET /api/orders?limit=50&offset=0&status=confirmed&orderType=market&startDate=2025-12-19&endDate=2025-12-20
```

**Query Parameters:**
- `limit` - Number of results (default: 50)
- `offset` - Pagination offset (default: 0)
- `status` - Filter by status (pending, routing, building, submitted, confirmed, failed)
- `orderType` - Filter by type (market, limit, sniper)
- `startDate` - Filter orders created after this date
- `endDate` - Filter orders created before this date

**Response:**
```json
{
  "orders": [...],
  "pagination": {
    "total": 100,
    "limit": 50,
    "offset": 0,
    "hasMore": true
  }
}
```

#### Get Order Failures
```http
GET /api/orders/:orderId/failures
```

**Response:**
```json
{
  "orderId": "abc-123-def-456",
  "failures": [
    {
      "id": 1,
      "attempt": 1,
      "max_attempts": 3,
      "error_message": "Failed to fetch quotes from DEXes",
      "error_step": "routing",
      "retryable": true,
      "occurred_at": "2025-12-19T13:19:54.093Z",
      ...
    }
  ],
  "count": 1
}
```

---

## 🔌 WebSocket Endpoints

### Order Status Stream

Connect to receive real-time updates for a specific order:

```javascript
const ws = new WebSocket('ws://localhost:3000/api/orders/status/:orderId');

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  console.log('Status:', update.status);
  // Status can be: pending, routing, building, submitted, confirmed, failed
};
```

**Message Format:**
```json
{
  "orderId": "abc-123-def-456",
  "status": "routing",
  "dex": "raydium",
  "txHash": "0x1234...",
  "executedPrice": 98.5,
  "retry": {
    "attempt": 2,
    "maxAttempts": 3,
    "delayMs": 2000
  }
}
```

### Active Orders Stream

Connect to receive all active orders (not completed or failed):

```javascript
const ws = new WebSocket('ws://localhost:3000/api/orders/active/stream');

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'active_orders') {
    console.log('Active orders:', data.orders);
  }
};
```

**Message Format:**
```json
{
  "type": "active_orders",
  "orders": [
    {
      "id": "abc-123",
      "order_type": "market",
      "token_in": "SOL",
      "token_out": "USDC",
      "amount": 1,
      "status": "routing",
      ...
    }
  ]
}
```

**Features:**
- Sends initial active orders list on connection
- Automatically updates when orders change status
- Removes orders when they complete or fail
- Real-time synchronization across all connected clients

---

## 📊 Order Types

### Market Order ✅ (Fully Implemented)

Executes immediately at the best available price.

**Request:**
```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "orderType": "market"
}
```

**Execution Flow:**
1. **Pending** - Order received and queued
2. **Routing** - Fetching quotes from Raydium and Meteora DEXes
3. **Building** - Creating transaction
4. **Submitted** - Executing swap on selected DEX
5. **Confirmed** - Transaction confirmed with txHash

### Limit Order 🚧 (Placeholder)

Executes when target price is reached.

**Request:**
```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1,
  "orderType": "limit",
  "limitPrice": 100.5
}
```

**Status:** Requires price monitoring implementation (see `backend/ORDER_TYPES.md`)

### Sniper Order 🚧 (Placeholder)

Executes on token launch detection.

**Request:**
```json
{
  "tokenIn": "SOL",
  "targetToken": "NEW_TOKEN_ADDRESS",
  "amount": 1,
  "orderType": "sniper"
}
```

**Status:** Requires launch detection implementation (see `backend/ORDER_TYPES.md`)

See `backend/ORDER_TYPES.md` for detailed extension guides.

---

## 🏗️ Architecture

### System Flow

```
┌─────────────┐
│   Frontend  │
│   (React)   │
└──────┬──────┘
       │ HTTP POST
       │ /api/orders/execute
       ▼
┌─────────────────┐
│  Backend API    │
│  (Fastify)      │
└──────┬──────────┘
       │
       ├──► Store in pendingOrders Map
       │
       │ Return orderId + WebSocket URL
       │
       ▼
┌─────────────────┐
│  BullMQ Queue   │
│  (Redis)        │
└──────┬──────────┘
       │
       ▼
┌─────────────────┐
│  Order Worker   │
│  (Background)   │
└──────┬──────────┘
       │
       ├──► Execute Order
       │    ├──► DEX Routing
       │    ├──► Transaction Build
       │    └──► Transaction Submit
       │
       ├──► Update Status via WebSocket
       │
       └──► Persist to PostgreSQL
```

### Data Flow

1. **Order Creation**
   - Client sends POST request → Backend validates → Returns orderId
   - Order stored temporarily until WebSocket connects

2. **WebSocket Connection**
   - Client connects to `/api/orders/status/:orderId`
   - Backend queues order for processing
   - Order persisted to PostgreSQL

3. **Order Processing**
   - Worker picks up job from queue
   - Executes order (routing → building → submitting)
   - Updates status via WebSocket at each step
   - Persists status to database

4. **Active Orders Stream**
   - Dashboard connects to `/api/orders/active/stream`
   - Receives initial active orders list
   - Gets real-time updates when orders change

### Components

**Backend:**
- **Controller** - Handles HTTP requests and WebSocket connections
- **Service** - Contains business logic for order execution
- **Repository** - Database operations with type conversion
- **Worker** - Background job processor with retry logic
- **WebSocket Manager** - Manages connections and broadcasts

**Frontend:**
- **API Service** - REST API client
- **WebSocket Service** - WebSocket connection manager
- **Components** - Reusable UI components
- **Pages** - Route-based page components

---

## 💻 Development

### Backend Development

**Start Development Server:**
```bash
cd backend
npm run dev
```

**Build for Production:**
```bash
npm run build
```

**Run Compiled Code:**
```bash
npm start
```

**Run Tests:**
```bash
npm test
```

**Key Files:**
- `src/app.ts` - Application setup
- `src/server.ts` - Server entry point
- `src/modules/orders/` - Order management
- `src/modules/queue/` - Job queue system

### Frontend Development

**Start Development Server:**
```bash
cd frontend
npm run dev
```

**Build for Production:**
```bash
npm run build
```

**Preview Production Build:**
```bash
npm run preview
```

**Key Files:**
- `src/App.tsx` - Main app with routing
- `src/pages/Dashboard.tsx` - Main dashboard
- `src/components/` - UI components
- `src/services/` - API and WebSocket clients

### Logging

**Log Files Location:**
```
backend/logs/order_execution_YYYY-MM-DD.log
```

**Log Format:**
```
[2025-12-19T13:19:54.093Z] [INFO] [MARKET] Order abc-123 | status: pending
[2025-12-19T13:19:54.293Z] [INFO] [MARKET] Order abc-123 | status: routing – fetching quotes
[2025-12-19T13:19:54.493Z] [ERROR] Order abc-123 failed: Network timeout
```

**Log Levels:**
- `INFO` - General information
- `ERROR` - Error messages
- `WARN` - Warning messages
- `DEBUG` - Debug information

---

## 🚢 Production Deployment

### 1. Build Frontend

```bash
cd frontend
npm run build
```

This creates optimized production build in `frontend/dist/`.

### 2. Build Backend

```bash
cd backend
npm run build
```

This compiles TypeScript to JavaScript in `backend/dist/`.

### 3. Set Environment Variables

```bash
export NODE_ENV=production
export DB_HOST=your-db-host
export DB_PORT=5432
export DB_NAME=order_execution
export DB_USER=your-db-user
export DB_PASSWORD=your-db-password
```

### 4. Start Production Server

```bash
cd backend
npm start
```

The backend will:
- Serve the frontend static files from `frontend/dist/`
- Run on port 3000 (or PORT environment variable)
- Handle both API requests and frontend routes

### 5. Process Management (Recommended)

Use PM2 or similar for process management:

```bash
npm install -g pm2
cd backend
pm2 start dist/server.js --name order-engine
pm2 save
pm2 startup
```

---

## 🔍 Troubleshooting

### Common Issues

**1. Database Connection Error**
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
**Solution:** Ensure PostgreSQL is running:
```bash
# macOS
brew services start postgresql

# Linux
sudo systemctl start postgresql
```

**2. Redis Connection Error**
```
Error: connect ECONNREFUSED 127.0.0.1:6379
```
**Solution:** Ensure Redis is running:
```bash
# macOS
brew services start redis

# Linux
sudo systemctl start redis
```

**3. WebSocket Connection Failed**
```
WebSocket connection failed
```
**Solution:** 
- Ensure backend is running on port 3000
- Check CORS configuration
- Verify WebSocket URL format

**4. TypeScript Compilation Errors**
```
Cannot find module '@fastify/cors'
```
**Solution:** Install missing dependencies:
```bash
cd backend
npm install
```

**5. Frontend Build Errors**
```
Property 'env' does not exist on type 'ImportMeta'
```
**Solution:** Ensure `frontend/src/vite-env.d.ts` exists (already created)

**6. Log Files Not Created**
**Solution:** Ensure `backend/logs/` directory has write permissions:
```bash
mkdir -p backend/logs
chmod 755 backend/logs
```

---

## 📚 Additional Documentation

- **Backend Structure**: `backend/STRUCTURE_EXPLANATION.md`
- **Database Setup**: `backend/DATABASE_SETUP.md`
- **Order Types**: `backend/ORDER_TYPES.md`
- **Token Explanation**: `backend/TOKEN_IN_OUT_EXPLANATION.md`

---

## 🛠️ Technologies Used

### Backend
- **Fastify** - High-performance HTTP server
- **BullMQ** - Job queue with Redis backend
- **PostgreSQL** - Relational database
- **WebSocket** - Real-time communication
- **TypeScript** - Type-safe development
- **ioredis** - Redis client library
- **pg** - PostgreSQL client library

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **React Router** - Client-side routing

---

## 📝 Scripts Reference

### Backend Scripts (`backend/package.json`)
- `npm run dev` - Start development server with hot reload
- `npm run build` - Compile TypeScript to JavaScript
- `npm start` - Run compiled JavaScript
- `npm test` - Run tests

### Frontend Scripts (`frontend/package.json`)
- `npm run dev` - Start Vite dev server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

---

## 🎯 Key Concepts

### TokenIn and TokenOut
- **tokenIn**: The token you're selling/spending (e.g., "SOL")
- **tokenOut**: The token you're buying/receiving (e.g., "USDC")
- Used for DEX routing to find the best exchange rate

See `backend/TOKEN_IN_OUT_EXPLANATION.md` for detailed explanation.

### Order Status Lifecycle
1. **pending** - Order received, waiting to be processed
2. **routing** - Fetching quotes from DEXes
3. **building** - Creating transaction
4. **submitted** - Transaction submitted to blockchain
5. **confirmed** - Transaction confirmed
6. **failed** - Order failed (after all retries)

### Retry Logic
- Default: 3 attempts
- Exponential backoff: 1s, 2s, 4s delays
- Retryable errors: DEX routing, transaction build/submit failures
- Non-retryable errors: Validation errors

---

## 📊 Database Schema

### Orders Table
- Stores all order records with execution status
- Tracks attempts, DEX used, transaction hash, executed price
- Indexed for fast queries by status, type, date

### Order Failures Table
- Stores detailed failure records for each retry attempt
- Includes error message, stack trace, order data snapshot
- Used for post-mortem analysis

See `backend/DATABASE_SETUP.md` for complete schema.

---

## 🔐 Security Considerations

- **CORS**: Enabled for all origins in development (restrict in production)
- **Input Validation**: All API endpoints validate request data
- **SQL Injection**: Protected using parameterized queries
- **Error Handling**: Errors logged but sensitive info not exposed

---

## 📈 Performance

- **Concurrency**: Worker processes up to 10 orders simultaneously
- **Database Pooling**: PostgreSQL connection pool (max 20 connections)
- **Job Queue**: Redis-backed for reliable job processing
- **WebSocket**: Efficient real-time updates

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

---

## 📄 License

ISC

---

## 🆘 Support

For issues and questions:
- Check the troubleshooting section
- Review documentation files in `backend/`
- Open an issue on GitHub

---

## 🎓 Learning Resources

- **Fastify**: https://www.fastify.io/
- **BullMQ**: https://docs.bullmq.io/
- **React**: https://react.dev/
- **TypeScript**: https://www.typescriptlang.org/
- **PostgreSQL**: https://www.postgresql.org/docs/

---

**Built with ❤️ for cryptocurrency order execution**
