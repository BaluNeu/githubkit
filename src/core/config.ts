import type { GitHubClientConfig, ResolvedConfig } from "../types/index.js";

const DEFAULTS = {
  baseUrl: "https://api.github.com",
  logLevel: "info",
  maxRetries: 3,
  timeoutMs: 10_000,
  userAgent: "githubkit/0.1.0",
} as const;

/**
 * Merges user config with defaults.
 * Centralising this means tests can override single fields cleanly.
 */
export function resolveConfig(config: GitHubClientConfig): ResolvedConfig {
  return {
    token: config.token,
    baseUrl: config.baseUrl?.replace(/\/$/, "") ?? DEFAULTS.baseUrl,
    logLevel: config.logLevel ?? DEFAULTS.logLevel,
    maxRetries: config.maxRetries ?? DEFAULTS.maxRetries,
    timeoutMs: config.timeoutMs ?? DEFAULTS.timeoutMs,
    userAgent: config.userAgent ?? DEFAULTS.userAgent,
  };
}