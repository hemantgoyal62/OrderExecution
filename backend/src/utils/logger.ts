import * as fs from "fs";
import * as path from "path";

/**
 * Check if we're running on Render
 * Render sets RENDER environment variable or RENDER_SERVICE_ID
 */
const isRenderDeployment = (): boolean => {
  return !!(
    process.env.RENDER ||
    process.env.RENDER_SERVICE_ID ||
    process.env.RENDER_SERVICE_NAME ||
    // Also check if DATABASE_URL contains render.com (common indicator)
    (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('render.com'))
  );
};

const isFileLoggingEnabled = !isRenderDeployment();

// Only set up file logging if not on Render
let logsDir: string | null = null;
if (isFileLoggingEnabled) {
  // Ensure logs directory exists (relative to backend directory)
  // Works in both development (src/) and production (dist/)
  const backendRoot = process.cwd(); // Backend directory
  logsDir = path.join(backendRoot, "logs");
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
}

/**
 * Get the log file path for today's date
 */
function getLogFilePath(): string {
  if (!logsDir) {
    throw new Error("File logging is disabled");
  }
  const today = new Date();
  const dateStr = today.toISOString().split("T")[0]; // YYYY-MM-DD format
  return path.join(logsDir!, `order_execution_${dateStr}.log`);
}

/**
 * Format log message with timestamp
 */
function formatLogMessage(level: string, message: string): string {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level}] ${message}\n`;
}

/**
 * Write log to file (only if file logging is enabled)
 */
function writeToFile(level: string, message: string): void {
  if (!isFileLoggingEnabled) {
    return; // Skip file logging on Render
  }
  
  try {
    const logFile = getLogFilePath();
    const formattedMessage = formatLogMessage(level, message);
    fs.appendFileSync(logFile, formattedMessage, "utf8");
  } catch (error) {
    // Fallback to console if file write fails
    console.error(`Failed to write to log file: ${error}`);
  }
}

/**
 * Logger utility that writes to console and optionally to file
 * On Render: Only console logs (Render dashboard shows console output)
 * On local/other platforms: Console + file logs
 */
export const log = {
  info: (msg: string) => {
    const formattedMsg = `[INFO] ${msg}`;
    console.log(formattedMsg);
    writeToFile("INFO", msg);
  },
  
  error: (msg: string) => {
    const formattedMsg = `[ERROR] ${msg}`;
    console.error(formattedMsg);
    writeToFile("ERROR", msg);
  },
  
  warn: (msg: string) => {
    const formattedMsg = `[WARN] ${msg}`;
    console.warn(formattedMsg);
    writeToFile("WARN", msg);
  },
  
  debug: (msg: string) => {
    const formattedMsg = `[DEBUG] ${msg}`;
    console.debug(formattedMsg);
    writeToFile("DEBUG", msg);
  }
};
