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

// Resource clients
export { ReposClient } from "./resources/repos.js";
export { IssuesClient } from "./resources/issues.js";
export { PullsClient } from "./resources/pulls.js";
export { UsersClient } from "./resources/users.js";

// Schema-derived types
export type { Repository, RepositoryOwner } from "./schemas/repos.js";
export type { Issue, Label, Milestone } from "./schemas/issues.js";
export type { PullRequest } from "./schemas/pulls.js";
export type { User } from "./schemas/users.js";