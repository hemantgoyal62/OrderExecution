const WebSocket = require("ws");

const WS_URL = "ws://localhost:3000/api/order/execute";

const ws = new WebSocket(WS_URL);

ws.on("open", () => {
  console.log("WebSocket connected to", WS_URL);

  // Example order payload
  const order = {
    tokenIn: "ETH",
    tokenOut: "USDC",
    amount: 1
  };

  console.log("Sending order:", order);
  ws.send(JSON.stringify(order));
});

ws.on("message", (data) => {
  try {
    const parsed = JSON.parse(data.toString());
    console.log("Received message:", parsed);
  } catch {
    console.log("Received raw message:", data.toString());
  }
});

ws.on("close", (code, reason) => {
  console.log("WebSocket closed:", code, reason?.toString?.() || "");
});

ws.on("error", (err) => {
  console.error("WebSocket error:", err);
});


