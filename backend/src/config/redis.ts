import { Redis } from "ioredis";

const getRedisConfig = () => {
  // Railway/Render/Upstash provide REDIS_URL
  if (process.env.REDIS_URL) {
    // Parse REDIS_URL format: redis://[:password@]host[:port][/db-number]
    const url = new URL(process.env.REDIS_URL);
    const hostname = url.hostname;
    const port = parseInt(url.port || '6379');
    const password = url.password || undefined;
    
    // Upstash requires TLS connections
    const isUpstash = hostname.includes('upstash.io');
    
    return {
      host: hostname,
      port: port,
      password: password,
      maxRetriesPerRequest: null,
      // Enable TLS for Upstash
      ...(isUpstash && {
        tls: {
          // Upstash uses self-signed certificates, so we need to allow them
          rejectUnauthorized: false
        }
      }),
    };
  }

  // Fallback to individual env vars
  const host = process.env.REDIS_HOST || "127.0.0.1";
  const isUpstash = host.includes('upstash.io');
  
  return {
    host: host,
    port: parseInt(process.env.REDIS_PORT || "6379"),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null,
    // Enable TLS for Upstash
    ...(isUpstash && {
      tls: {
        rejectUnauthorized: false
      }
    }),
  };
};

export const redis = new Redis(getRedisConfig());

// Add connection event handlers for debugging
redis.on("connect", () => {
  console.log("🟢 Redis: Connecting...");
});

redis.on("ready", () => {
  console.log("✅ Redis: Connected and ready");
});

redis.on("error", (err) => {
  console.error("❌ Redis: Connection error:", err.message);
  console.error("Redis config:", {
    host: getRedisConfig().host,
    port: getRedisConfig().port,
    hasPassword: !!getRedisConfig().password,
    hasTLS: !!(getRedisConfig() as any).tls
  });
});

redis.on("close", () => {
  console.log("🔴 Redis: Connection closed");
});

redis.on("reconnecting", (delay: number) => {
  console.log(`🟡 Redis: Reconnecting in ${delay}ms...`);
});

// Verify connection on startup
redis.ping()
  .then(() => {
    console.log("✅ Redis: Ping successful - connection verified");
  })
  .catch((err) => {
    console.error("❌ Redis: Ping failed - connection not working:", err.message);
  });