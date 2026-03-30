import { pino } from "pino";
import type { ResolvedConfig } from "../types/index.js";

/**
 * Creates a pino logger that:
 *  - redacts the auth token anywhere in log output
 *  - stamps every log with the SDK name
 *  - uses JSON by default (structured, machine-readable)
 */
export function createLogger(config: ResolvedConfig) {
  return pino({
    level: config.logLevel,
    name: "githubkit",
    redact: {
      // Redact token wherever it appears — including nested objects
      paths: ["token", "*.token", "headers.authorization", "*.headers.authorization"],
      censor: "[REDACTED]",
    },
    base: {
      sdk: "githubkit",
    },
  });
}

export type Logger = ReturnType<typeof createLogger>;
