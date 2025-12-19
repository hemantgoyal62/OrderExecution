const WebSocket = require("ws");
const http = require("http");

const API_URL = "http://localhost:3000/api/orders/execute";

console.log("🧪 Testing Error Handling & Retry Logic\n");
console.log("=".repeat(60));
console.log("Note: Orders have a 10% chance of DEX routing failure,");
console.log("5% chance of transaction build failure, and 8% chance");
console.log("of transaction submission failure for testing purposes.\n");
console.log("=".repeat(60));

function testOrder(description, orderData) {
  return new Promise((resolve, reject) => {
    console.log(`\n${"-".repeat(60)}`);
    console.log(`📤 ${description}`);
    console.log(`${"-".repeat(60)}\n`);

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
          let retryCount = 0;

          ws.on("open", () => {
            console.log("✅ WebSocket connected\n");
            console.log("📡 Listening for status updates...\n");
          });

          ws.on("message", (data) => {
            try {
              const parsed = JSON.parse(data.toString());
              messages.push(parsed);
              const status = parsed.status?.toUpperCase() || "UNKNOWN";
              
              if (parsed.retry) {
                retryCount++;
                console.log(`\n🔄 RETRY ATTEMPT ${parsed.retry.attempt}/${parsed.retry.maxAttempts}`);
                if (parsed.retry.error) {
                  console.log(`   Error: ${parsed.retry.error}`);
                }
                console.log(`   Retrying in ${parsed.retry.delayMs}ms...`);
                if (parsed.message) {
                  console.log(`   ${parsed.message}`);
                }
              } else if (status === "CONFIRMED") {
                console.log(`\n✅ FINAL STATUS: CONFIRMED`);
                console.log(JSON.stringify(parsed, null, 2));
                if (retryCount > 0) {
                  console.log(`\n💡 Order succeeded after ${retryCount} retry(ies)`);
                }
                ws.close();
                resolve({ success: true, messages, retryCount, finalStatus: status });
              } else if (status === "FAILED") {
                console.log(`\n❌ FINAL STATUS: FAILED`);
                console.log(JSON.stringify(parsed, null, 2));
                if (parsed.attempts) {
                  console.log(`\n💡 Order failed after ${parsed.attempts} attempt(s)`);
                }
                ws.close();
                resolve({ success: false, messages, retryCount, finalStatus: status });
              } else {
                console.log(`  🔄 ${status}`);
              }
            } catch {
              console.log("  📨 Raw:", data.toString());
            }
          });

          ws.on("close", () => {
            console.log("\n🔌 WebSocket closed");
            resolve({ success: true, messages, retryCount });
          });

          ws.on("error", (err) => {
            console.error("❌ WebSocket error:", err);
            reject(err);
          });

          // Timeout after 30 seconds (to allow for retries)
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              console.log("\n⏱️  Test timeout - closing connection");
              ws.close();
            }
            resolve({ success: true, messages, retryCount, timeout: true });
          }, 30000);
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
  // Test multiple orders to increase chance of seeing retries
  const tests = [
    { desc: "Order 1 (may retry)", data: { tokenIn: "SOL", tokenOut: "USDC", amount: 1 } },
    { desc: "Order 2 (may retry)", data: { tokenIn: "ETH", tokenOut: "USDC", amount: 0.5 } },
    { desc: "Order 3 (may retry)", data: { tokenIn: "SOL", tokenOut: "USDC", amount: 2 } },
  ];

  const results = [];

  for (const test of tests) {
    const result = await testOrder(test.desc, test.data);
    results.push(result);
    await new Promise(resolve => setTimeout(resolve, 3000)); // Wait between tests
  }

  console.log("\n" + "=".repeat(60));
  console.log("📊 Test Summary");
  console.log("=".repeat(60));
  
  const successful = results.filter(r => r.finalStatus === "CONFIRMED").length;
  const failed = results.filter(r => r.finalStatus === "FAILED").length;
  const withRetries = results.filter(r => r.retryCount > 0).length;

  console.log(`\n✅ Successful orders: ${successful}`);
  console.log(`❌ Failed orders: ${failed}`);
  console.log(`🔄 Orders with retries: ${withRetries}`);
  console.log(`\n💡 Check order-failures.json for failure details`);
  console.log("=".repeat(60) + "\n");
}

runTests().catch(console.error);

