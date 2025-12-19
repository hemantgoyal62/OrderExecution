const WebSocket = require("ws");

const WS_URL = "ws://localhost:3000/api/order/execute";

console.log("🧪 Testing DEX Router Feature\n");
console.log("Connecting to", WS_URL, "...\n");

const ws = new WebSocket(WS_URL);

let messageCount = 0;

ws.on("open", () => {
  console.log("✅ WebSocket connected\n");

  const order = {
    tokenIn: "SOL",
    tokenOut: "USDC",
    amount: 1
  };

  console.log("📤 Sending order:", JSON.stringify(order, null, 2), "\n");
  console.log("⏳ Waiting for status updates...\n");
  console.log("─".repeat(60));
  ws.send(JSON.stringify(order));
});

ws.on("message", (data) => {
  messageCount++;
  try {
    const parsed = JSON.parse(data.toString());
    const status = parsed.status?.toUpperCase() || "UNKNOWN";
    const timestamp = new Date().toLocaleTimeString();
    
    console.log(`\n[${timestamp}] Message #${messageCount}:`);
    
    if (status === "PENDING") {
      console.log("  🔵 Status: PENDING");
      console.log("  📋 Order ID:", parsed.orderId);
    } else if (status === "ROUTING") {
      console.log("  🔍 Status: ROUTING");
      console.log("  💡 Fetching quotes from Raydium and Meteora...");
    } else if (status === "BUILDING") {
      console.log("  🔨 Status: BUILDING");
      console.log("  💡 Creating transaction...");
    } else if (status === "SUBMITTED") {
      console.log("  📤 Status: SUBMITTED");
      console.log("  💡 Executing swap on chosen DEX...");
    } else if (status === "CONFIRMED") {
      console.log("  ✅ Status: CONFIRMED");
      console.log("  📊 Full result:", JSON.stringify(parsed, null, 2));
      console.log("\n" + "─".repeat(60));
      console.log("\n✨ Order execution completed!");
      console.log("💡 Check server logs for DEX routing decisions (Raydium vs Meteora comparison)\n");
    } else if (status === "FAILED") {
      console.log("  ❌ Status: FAILED");
      console.log("  ⚠️  Error:", parsed.error || "Unknown error");
    } else {
      console.log("  📨 Status:", status);
      console.log("  📊 Data:", JSON.stringify(parsed, null, 2));
    }
  } catch {
    console.log("  📨 Raw message:", data.toString());
  }
});

ws.on("close", (code, reason) => {
  console.log("\n" + "─".repeat(60));
  console.log("🔌 WebSocket closed");
  console.log("  Code:", code);
  console.log("  Reason:", reason?.toString() || "None");
  console.log(`\n📊 Total messages received: ${messageCount}`);
  process.exit(0);
});

ws.on("error", (err) => {
  console.error("❌ WebSocket error:", err.message);
  process.exit(1);
});

// Timeout after 10 seconds
setTimeout(() => {
  if (ws.readyState === WebSocket.OPEN) {
    console.log("\n⏱️  Test timeout - closing connection");
    ws.close();
  }
}, 10000);

