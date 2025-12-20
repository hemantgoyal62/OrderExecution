import { app } from "./app";
import { orderQueue } from "./modules/queue/order.queue";
import { v4 as uuid } from "uuid";

// Test order (commented out - uncomment to test)
// setTimeout(async () => {
//   await orderQueue.add("execute-order", {
//     orderId: uuid(),
//     orderType: "market",
//     tokenIn: "SOL",
//     tokenOut: "USDC",
//     amount: 1
//   });
// }, 2000);

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const start = async () => {
  try {
    await app.listen({ port: Number(PORT), host: HOST });
    console.log(`🚀 Server running on http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();