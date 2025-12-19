const WebSocket = require("ws");
const http = require("http");

const API_URL = "http://localhost:3000/api/orders/execute";

function testOrderType(orderType, orderData, description) {
  return new Promise((resolve, reject) => {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`🧪 Testing ${description}`);
    console.log(`${"=".repeat(60)}\n`);

    const postData = JSON.stringify(orderData);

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
        try {
          const response = JSON.parse(data);
          
          if (res.statusCode !== 200) {
            console.log(`❌ HTTP ${res.statusCode}:`, response);
            resolve({ success: false, response });
            return;
          }

          console.log(`✅ Order created:`, response);
          const { orderId, wsUrl } = response;

          // Connect to WebSocket
          const ws = new WebSocket(wsUrl);
          let messages = [];

          ws.on("open", () => {
            console.log("✅ WebSocket connected\n");
          });

          ws.on("message", (data) => {
            try {
              const parsed = JSON.parse(data.toString());
              messages.push(parsed);
              const status = parsed.status?.toUpperCase() || "UNKNOWN";
              
              if (status === "CONFIRMED" || status === "FAILED") {
                console.log(`\n📊 Final Status: ${status}`);
                console.log(JSON.stringify(parsed, null, 2));
                ws.close();
                resolve({ success: true, messages, finalStatus: status });
              } else {
                console.log(`  🔄 ${status}`);
              }
            } catch {
              console.log("  📨 Raw:", data.toString());
            }
          });

          ws.on("close", () => {
            console.log("\n🔌 WebSocket closed");
            resolve({ success: true, messages });
          });

          ws.on("error", (err) => {
            console.error("❌ WebSocket error:", err);
            reject(err);
          });

          // Timeout
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.close();
            }
            resolve({ success: true, messages, timeout: true });
          }, 15000);
        } catch (err) {
          console.error("❌ Failed to parse response:", err);
          reject(err);
        }
      });
    });

    req.on("error", (err) => {
      console.error("❌ HTTP request error:", err);
      reject(err);
    });

    req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log("🧪 Order Type Selection Tests\n");

  // Test 1: Market Order (default)
  await testOrderType("market", {
    tokenIn: "SOL",
    tokenOut: "USDC",
    amount: 1,
    orderType: "market"
  }, "Market Order (explicit)");

  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test 2: Market Order (default - no orderType specified)
  await testOrderType("market", {
    tokenIn: "SOL",
    tokenOut: "USDC",
    amount: 1
    // orderType omitted - should default to "market"
  }, "Market Order (default)");

  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test 3: Limit Order (should fail with not implemented message)
  await testOrderType("limit", {
    tokenIn: "SOL",
    tokenOut: "USDC",
    amount: 1,
    orderType: "limit",
    limitPrice: 100.5
  }, "Limit Order (should show not implemented)");

  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test 4: Sniper Order (should fail with not implemented message)
  await testOrderType("sniper", {
    tokenIn: "SOL",
    targetToken: "NEW_TOKEN_ADDRESS",
    amount: 1,
    orderType: "sniper"
  }, "Sniper Order (should show not implemented)");

  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test 5: Invalid order type
  await testOrderType("invalid", {
    tokenIn: "SOL",
    tokenOut: "USDC",
    amount: 1,
    orderType: "invalid"
  }, "Invalid Order Type (should return 400)");

  console.log("\n" + "=".repeat(60));
  console.log("✨ All tests completed!");
  console.log("=".repeat(60) + "\n");
}

runTests().catch(console.error);

