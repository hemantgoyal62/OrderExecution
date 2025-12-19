const WebSocket = require("ws");
const http = require("http");

const API_URL = "http://localhost:3000/api/orders/execute";

console.log("🧪 Testing HTTP → WebSocket Pattern\n");
console.log("=" .repeat(60));

// Step 1: POST order to HTTP endpoint
console.log("\n📤 Step 1: POST order to /api/orders/execute");
const order = {
  tokenIn: "SOL",
  tokenOut: "USDC",
  amount: 1
};

console.log("Order payload:", JSON.stringify(order, null, 2));

const postData = JSON.stringify(order);

const options = {
  hostname: "localhost",
  port: 3000,
  path: "/api/orders/execute",
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = "";

  res.on("data", (chunk) => {
    data += chunk;
  });

  res.on("end", () => {
    console.log(`\n✅ HTTP Response (${res.statusCode}):`);
    try {
      const response = JSON.parse(data);
      console.log(JSON.stringify(response, null, 2));

      if (response.orderId) {
        const orderId = response.orderId;
        const wsUrl = response.wsUrl || `ws://localhost:3000/api/orders/status/${orderId}`;

        console.log("\n" + "=".repeat(60));
        console.log("\n🔌 Step 2: Connecting to WebSocket for status streaming");
        console.log(`WebSocket URL: ${wsUrl}`);
        console.log(`Order ID: ${orderId}\n`);

        // Step 2: Connect to WebSocket endpoint
        const ws = new WebSocket(wsUrl);

        let messageCount = 0;

        ws.on("open", () => {
          console.log("✅ WebSocket connected");
          console.log("⏳ Waiting for status updates...\n");
          console.log("-".repeat(60));
          // Give a moment for the connection to be fully registered
          setTimeout(() => {
            console.log("📡 WebSocket ready, listening for status updates...\n");
          }, 100);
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
              console.log("\n" + "-".repeat(60));
              console.log("\n✨ Order execution completed!");
              console.log("💡 Check server logs for DEX routing decisions\n");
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
          console.log("\n" + "=".repeat(60));
          console.log("🔌 WebSocket closed");
          console.log(`  Code: ${code}`);
          console.log(`  Reason: ${reason?.toString() || "None"}`);
          console.log(`\n📊 Total messages received: ${messageCount}`);
          process.exit(0);
        });

        ws.on("error", (err) => {
          console.error("❌ WebSocket error:", err.message);
          process.exit(1);
        });

        // Timeout after 15 seconds
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            console.log("\n⏱️  Test timeout - closing connection");
            ws.close();
          }
        }, 15000);
      } else {
        console.error("❌ No orderId in response");
        process.exit(1);
      }
    } catch (err) {
      console.error("❌ Failed to parse response:", err);
      console.log("Raw response:", data);
      process.exit(1);
    }
  });
});

req.on("error", (err) => {
  console.error("❌ HTTP request error:", err.message);
  process.exit(1);
});

req.write(postData);
req.end();

