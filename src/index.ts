// Public factory
export { createClient } from "./client.js";
export type { GitHubClient } from "./client.js";

// Public types only — no internals
export {
  GitHubApiError,
} from "./types/index.js";

export type {
  Result,
  GitHubErrorCode,
  GitHubClientConfig,
  RateLimitInfo,
  PaginationInfo,
  PaginatedResult,
} from "./types/index.js";