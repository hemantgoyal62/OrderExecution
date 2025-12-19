import Fastify from "fastify";
import websocket from "@fastify/websocket";
import cors from "@fastify/cors";
import staticFiles from "@fastify/static";
import { join } from "path";
import "./modules/queue/order.worker"
import { orderController } from "./modules/orders/orders.controller";
import { initializeDatabase } from "./config/postgres";

// Initialize database on startup
initializeDatabase().catch((err) => {
  console.error("Failed to initialize database:", err);
  // Continue anyway - database might not be available in all environments
});

export const app = Fastify({ logger: true });

// Enable CORS for frontend
app.register(cors, {
  origin: true, // Allow all origins in development
  credentials: true
});

app.register(websocket);
app.register(orderController);

// Root route - helpful message in development
// app.get("/", async (request, reply) => {
//   return reply.code(404).send({ error: "Not found" });
//   if (process.env.NODE_ENV === "production") {
//     // In production, static files are served, so this shouldn't be reached
//   } else {
//     // In development, provide helpful information
//     return reply.send({
//       message: "Order Execution Engine API",
//       version: "1.0.0",
//       status: "running",
//       endpoints: {
//         api: "http://localhost:3000/api",
//         websocket: "ws://localhost:3000/api/orders/status/:orderId"
//       },
//       frontend: "The frontend should be running on http://localhost:5173",
//       instructions: "To start the frontend, run: cd frontend && npm run dev"
//     });
//   }
// });

// Serve static files from frontend build in production
if (true || process.env.NODE_ENV === "production") {
  app.register(staticFiles, {
    root: join(__dirname, "../../frontend/dist"),
    prefix: "/",
  });

  // Serve index.html for all non-API routes
  app.setNotFoundHandler((request, reply) => {
    if (!request.url.startsWith("/api")) {
      reply.sendFile("index.html");
    } else {
      reply.code(404).send({ error: "Not found" });
    }
  });
}