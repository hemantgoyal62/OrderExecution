import * as fs from "fs";
import * as path from "path";

// Ensure logs directory exists (relative to backend directory)
// Works in both development (src/) and production (dist/)
const backendRoot = process.cwd(); // Backend directory
const logsDir = path.join(backendRoot, "logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

/**
 * Get the log file path for today's date
 */
function getLogFilePath(): string {
  const today = new Date();
  const dateStr = today.toISOString().split("T")[0]; // YYYY-MM-DD format
  return path.join(logsDir, `order_execution_${dateStr}.log`);
}

/**
 * Format log message with timestamp
 */
function formatLogMessage(level: string, message: string): string {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level}] ${message}\n`;
}

/**
 * Write log to file
 */
function writeToFile(level: string, message: string): void {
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
 * Logger utility that writes to both console and file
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
