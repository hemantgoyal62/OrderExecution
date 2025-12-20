import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { v4 as uuid } from "uuid";
import type { RawData } from "ws";
import { orderQueue } from "../queue/order.queue";
import { wsManager } from "../websocket/ws.manager";
import { OrderRequest } from "./order.types";
import { createOrder, getOrderById, getOrderHistory, getOrderFailures, getActiveOrders, OrderRecord } from "./order.repository";

// Temporary store for orders waiting for WebSocket connection
const pendingOrders = new Map<string, OrderRequest>();

export async function orderController(app: FastifyInstance) {
  // HTTP POST endpoint: accepts order, validates, returns orderId
  app.post(
    "/api/orders/execute",
    {
      schema: {
        body: {
          type: "object",
          required: ["tokenIn", "tokenOut", "amount"],
          properties: {
            tokenIn: { type: "string" },
            tokenOut: { type: "string" },
            amount: { type: "number", minimum: 0 },
            orderType: { 
              type: "string", 
              enum: ["market", "limit", "sniper"],
              default: "market"
            },
            limitPrice: { type: "number", minimum: 0 },
            targetToken: { type: "string" },
            launchTime: { type: "number" }
          }
        }
      }
    },
    async (request: FastifyRequest<{ Body: OrderRequest }>, reply: FastifyReply) => {
      try {
        const body = request.body;
        
        // Validate basic order fields
        if (!body.tokenIn || !body.tokenOut || !body.amount || body.amount <= 0) {
          return reply.code(400).send({
            error: "Invalid order payload",
            message: "tokenIn, tokenOut, and amount (positive number) are required"
          });
        }

        // Set default orderType to "market" if not provided
        const orderType = body.orderType || "market";

        // Validate order type specific requirements
        if (orderType === "limit" && !body.limitPrice) {
          return reply.code(400).send({
            error: "Invalid limit order",
            message: "limitPrice is required for limit orders"
          });
        }

        if (orderType === "sniper" && !body.targetToken) {
          return reply.code(400).send({
            error: "Invalid sniper order",
            message: "targetToken is required for sniper orders"
          });
        }

        // Generate orderId
        const orderId = uuid();

        // Prepare order data
        const orderData = {
          orderId,
          orderType: orderType,
          ...body
        };

        // Persist order to database immediately
        createOrder(orderData).catch(err => {
          console.error(`Failed to persist order ${orderId} to database:`, err);
          // Continue anyway - don't block order execution
        });

        // Queue the order immediately (don't wait for WebSocket)
        try {
          const job = await orderQueue.add("execute-order", orderData);
          console.log(`✅ Order ${orderId} added to queue immediately - Job ID: ${job.id}`);
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          console.error(`❌ Failed to queue order ${orderId}:`, errorMessage);
          console.error("Error details:", err);
          console.error("Order data:", JSON.stringify(orderData, null, 2));
          
          // Return error response
          return reply.code(500).send({
            error: "Failed to queue order",
            message: errorMessage,
            orderId
          });
        }

        // Store order for WebSocket connection (optional - for status updates)
        // This allows WebSocket to connect later and still get updates
        const orderWithType = { ...body, orderType };
        pendingOrders.set(orderId, orderWithType);
        
        // Clean up after 30 seconds if WebSocket never connects
        setTimeout(() => {
          if (pendingOrders.has(orderId)) {
            console.log(`ℹ️ Order ${orderId} - WebSocket never connected, but order is already queued`);
            pendingOrders.delete(orderId);
          }
        }, 30000);

        // Determine WebSocket protocol (ws:// or wss://)
        const protocol = request.headers['x-forwarded-proto'] === 'https' || 
                        request.headers.host?.includes('render.com') || 
                        request.headers.host?.includes('onrender.com')
                        ? 'wss' : 'ws';
        const wsUrl = `${protocol}://${request.headers.host}/api/orders/status/${orderId}`;

        // Return orderId immediately with WebSocket URL for status streaming
        return reply.code(200).send({
          orderId,
          status: "pending",
          wsUrl: wsUrl
        });
      } catch (err) {
        return reply.code(400).send({
          error: "Invalid request",
          message: err instanceof Error ? err.message : "Unknown error"
        });
      }
    }
  );

  // WebSocket endpoint for status streaming (client connects after POST)
  app.get(
    "/api/orders/status/:orderId",
    { websocket: true },
    async (connection: any, request: FastifyRequest<{ Params: { orderId: string } }>) => {
      const orderId = request.params.orderId;
      console.log(`🔌 WebSocket connection established for orderId: ${orderId}`);
      
      // Try different ways to access the socket
      let socket = connection.socket;
      if (!socket && connection && typeof connection.on === 'function') {
        socket = connection;
      }
      if (!socket && (connection as any).websocket) {
        socket = (connection as any).websocket;
      }

      if (!socket || typeof socket.on !== 'function') {
        console.error("❌ WebSocket socket is undefined or invalid");
        console.error("Connection type:", typeof connection, "Keys:", Object.keys(connection || {}));
        return;
      }

      // Register WebSocket connection for this orderId
      wsManager.add(orderId, socket);
      console.log(`📋 Registered WebSocket for orderId: ${orderId}`);

      // Check if we have a pending order for this orderId
      // Note: Order is already queued when created, this is just for WebSocket status updates
      const pendingOrder = pendingOrders.get(orderId);
      if (pendingOrder) {
        console.log(`✅ WebSocket connected for order ${orderId} (order already queued)`);
        pendingOrders.delete(orderId);

        // Send current order status from database
        try {
          const orderData = await getOrderById(orderId);
          if (orderData) {
            socket.send(JSON.stringify({ 
              orderId, 
              ...orderData
            }));
          } else {
            socket.send(JSON.stringify({ orderId, status: "pending" }));
          }
        } catch (err) {
          console.error(`Failed to fetch order ${orderId} status:`, err);
          socket.send(JSON.stringify({ orderId, status: "pending" }));
        }
      } else {
        console.log(`⚠️ No pending order found for ${orderId} - may have expired or already processed`);
        // Still register the socket in case order is already processing
        // Try to fetch existing order from database
        try {
          const orderData = await getOrderById(orderId);
          if (orderData) {
            socket.send(JSON.stringify({ 
              orderId, 
              ...orderData
            }));
          } else {
            socket.send(JSON.stringify({ orderId, status: "pending" }));
          }
        } catch (err) {
          console.error(`Failed to fetch order ${orderId} from database:`, err);
          socket.send(JSON.stringify({ orderId, status: "pending" }));
        }
      }

      socket.on("close", () => {
        console.log(`🔌 WebSocket closed for order: ${orderId}`);
        wsManager.remove(orderId);
      });

      socket.on("error", (err: Error) => {
        console.error(`❌ WebSocket error for order: ${orderId}`, err);
        wsManager.remove(orderId);
      });
    }
  );

  // Get order by ID
  app.get("/api/orders/:orderId", async (request: FastifyRequest<{ Params: { orderId: string } }>, reply: FastifyReply) => {
    try {
      const { orderId } = request.params;
      const order = await getOrderById(orderId);

      if (!order) {
        return reply.code(404).send({
          error: "Order not found",
          message: `Order with ID ${orderId} does not exist`
        });
      }

      return reply.code(200).send(order);
    } catch (err) {
      return reply.code(500).send({
        error: "Internal server error",
        message: err instanceof Error ? err.message : "Unknown error"
      });
    }
  });

  // Get order history with filters
  app.get("/api/orders", async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const limit = parseInt((request.query as any)?.limit || "50");
      const offset = parseInt((request.query as any)?.offset || "0");
      const status = (request.query as any)?.status;
      const orderType = (request.query as any)?.orderType;
      const startDate = (request.query as any)?.startDate ? new Date((request.query as any).startDate) : undefined;
      const endDate = (request.query as any)?.endDate ? new Date((request.query as any).endDate) : undefined;

      const result = await getOrderHistory(limit, offset, {
        status,
        orderType,
        startDate,
        endDate
      });

      return reply.code(200).send({
        orders: result.orders,
        pagination: {
          total: result.total,
          limit,
          offset,
          hasMore: offset + limit < result.total
        }
      });
    } catch (err) {
      return reply.code(500).send({
        error: "Internal server error",
        message: err instanceof Error ? err.message : "Unknown error"
      });
    }
  });

  // Get order failures
  app.get("/api/orders/:orderId/failures", async (request: FastifyRequest<{ Params: { orderId: string } }>, reply: FastifyReply) => {
    try {
      const { orderId } = request.params;
      const failures = await getOrderFailures(orderId);

      return reply.code(200).send({
        orderId,
        failures,
        count: failures.length
      });
    } catch (err) {
      return reply.code(500).send({
        error: "Internal server error",
        message: err instanceof Error ? err.message : "Unknown error"
      });
    }
  });

  // WebSocket endpoint for active orders stream
  app.get(
    "/api/orders/active/stream",
    { websocket: true },
    async (connection: any, request: FastifyRequest) => {
      console.log("🔌 Active orders WebSocket connection established");
      
      // Try different ways to access the socket
      let socket = connection.socket;
      if (!socket && connection && typeof connection.on === 'function') {
        socket = connection;
      }
      if (!socket && (connection as any).websocket) {
        socket = (connection as any).websocket;
      }

      if (!socket || typeof socket.on !== 'function') {
        console.error("❌ WebSocket socket is undefined or invalid");
        return;
      }

      // Register this client for active orders updates
      wsManager.addActiveOrdersClient(socket);

      // Send initial active orders list
      try {
        const activeOrders = await getActiveOrders();
        socket.send(JSON.stringify({
          type: "active_orders",
          orders: activeOrders
        }));
      } catch (err) {
        console.error("Failed to fetch initial active orders:", err);
        socket.send(JSON.stringify({
          type: "error",
          message: "Failed to fetch active orders"
        }));
      }

      socket.on("close", () => {
        console.log("🔌 Active orders WebSocket closed");
        wsManager.removeActiveOrdersClient(socket);
      });

      socket.on("error", (err: Error) => {
        console.error("❌ Active orders WebSocket error:", err);
        wsManager.removeActiveOrdersClient(socket);
      });
    }
  );

  // Keep the old GET endpoint for backward compatibility (optional)
  app.get(
    "/api/order/execute",
    { websocket: true },
    (connection: any, request: any) => {
      console.log("🔌 WebSocket connection established (legacy GET endpoint)");
      const socket = connection.socket;

      if (!socket) {
        console.error("❌ WebSocket socket is undefined");
        const directSocket = connection;
        if (directSocket && typeof directSocket.on === 'function') {
          return setupSocketHandlers(directSocket);
        }
        return;
      }

      setupSocketHandlers(socket);
    }
  );
}

function setupSocketHandlers(socket: any) {
  let currentOrderId: string | null = null;
  
  console.log("📝 Setting up WebSocket handlers");

  socket.on("message", async (raw: RawData) => {
    console.log("📨 Message received");
    try {
      const body = JSON.parse(raw.toString());
      const orderId = uuid();
      currentOrderId = orderId;

      socket.send(
        JSON.stringify({ orderId, status: "pending" })
      );

      wsManager.add(orderId, socket);

      // Ensure orderType is set (default to "market")
      console.log("🔍 Order data:", body);
      const orderData = {
        orderId,
        orderType: body.orderType || "market",
        ...body
      };

      // Add order to queue with better error handling
      try {
        const job = await orderQueue.add("execute-order", orderData);
        console.log(`✅ Order ${orderId} added to queue (legacy endpoint) - Job ID: ${job.id}`);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`❌ Failed to queue order ${orderId} (legacy endpoint):`, errorMessage);
        console.error("Error details:", err);
        socket.send(
          JSON.stringify({ status: "failed", error: `Failed to queue order: ${errorMessage}` })
        );
      }
    } catch (err) {
      socket.send(
        JSON.stringify({ status: "failed", error: "Invalid order payload" })
      );
    }
  });

  socket.on("close", () => {
    console.log("🔌 WebSocket closed");
    if (currentOrderId) {
      wsManager.remove(currentOrderId);
    }
  });

  socket.on("error", (err: Error) => {
    console.error("❌ WebSocket error:", err);
    if (currentOrderId) {
      wsManager.remove(currentOrderId);
    }
  });
  
  socket.on("open", () => {
    console.log("✅ WebSocket opened");
  });
}