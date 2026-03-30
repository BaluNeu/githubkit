/**
 * Result type — every SDK method returns this.
 * No exceptions leak to callers. Ever.
 */
export type Result<T, E = GitHubApiError> =
  | { data: T; error: null }
  | { data: null; error: E };

/**
 * All possible error codes — discriminated union lets
 * callers handle specific cases without casting.
 */
export type GitHubErrorCode =
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "RATE_LIMITED"
  | "UNPROCESSABLE"
  | "SERVER_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "UNKNOWN";

/**
 * Normalized error — never raw HTTP, always structured.
 */
export class GitHubApiError extends Error {
  readonly code: GitHubErrorCode;
  readonly status: number | null;
  readonly docsUrl: string | null;
  readonly retryHint: boolean;
  readonly correlationId: string | null;

  constructor(opts: {
    message: string;
    code: GitHubErrorCode;
    status?: number | undefined;
    docsUrl?: string | undefined;
    retryHint?: boolean | undefined;
    correlationId?: string | undefined;
  }) {
    super(opts.message);
    this.name = "GitHubApiError";
    this.code = opts.code;
    this.status = opts.status ?? null;
    this.docsUrl = opts.docsUrl ?? null;
    this.retryHint = opts.retryHint ?? false;
    this.correlationId = opts.correlationId ?? null;
  }
}

/**
 * Client configuration — all fields typed, token redacted in logs.
 */
export interface GitHubClientConfig {
  /** Personal access token or fine-grained token */
  token: string;
  /** Base URL — override for GitHub Enterprise */
  baseUrl?: string;
  /** Log level — defaults to 'info' */
  logLevel?: "trace" | "debug" | "info" | "warn" | "error" | "silent";
  /** Max retry attempts on transient failures — defaults to 3 */
  maxRetries?: number;
  /** Request timeout in ms — defaults to 10000 */
  timeoutMs?: number;
  /** User-Agent header appended to all requests */
  userAgent?: string;
}

/** Resolved config with all defaults filled in */
export interface ResolvedConfig {
  token: string;
  baseUrl: string;
  logLevel: NonNullable<GitHubClientConfig["logLevel"]>;
  maxRetries: number;
  timeoutMs: number;
  userAgent: string;
}

/** Pagination metadata parsed from Link header */
export interface PaginationInfo {
  nextPage: number | null;
  prevPage: number | null;
  lastPage: number | null;
  firstPage: number | null;
}

/** Paginated response envelope */
export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationInfo;
  totalCount: number | null;
}

/** Raw rate limit info from response headers */
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  resetAt: Date;
  used: number;
  resource: string;
}

/** Options passed to every HTTP request */
export interface RequestOptions {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}