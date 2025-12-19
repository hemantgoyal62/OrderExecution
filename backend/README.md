# Backend - Order Execution Engine

> **Note**: This is a backend-specific README. For the complete project documentation, see the [main README](../README.md).

## Quick Reference

### Installation
```bash
npm install
```

### Development
```bash
npm run dev        # Start with hot reload
npm run build      # Compile TypeScript
npm start          # Run compiled code
```

### Configuration
- Database: `src/config/postgres.ts`
- Redis: `src/config/redis.ts`
- Logging: `src/utils/logger.ts`

### API Endpoints
- `POST /api/orders/execute` - Create order
- `GET /api/orders/:orderId` - Get order
- `GET /api/orders` - Get order history
- `GET /api/orders/:orderId/failures` - Get failures
- `GET /api/orders/status/:orderId` - WebSocket (order status)
- `GET /api/orders/active/stream` - WebSocket (active orders)

### Documentation
- [Complete Project README](../README.md)
- [Database Setup](./DATABASE_SETUP.md)
- [Order Types](./ORDER_TYPES.md)
- [Structure Explanation](./STRUCTURE_EXPLANATION.md)
- [Token Explanation](./TOKEN_IN_OUT_EXPLANATION.md)
