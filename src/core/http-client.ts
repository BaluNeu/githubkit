import type {
  ResolvedConfig,
  RequestOptions,
  Result,
  RateLimitInfo,
} from "../types/index.js";
import type { Logger } from "./logger.js";
import { GitHubApiError } from "../types/index.js";
import { normalizeHttpError, normalizeNetworkError } from "./errors.js";

/** Parses rate limit headers from any GitHub API response */
function parseRateLimitHeaders(headers: Headers): RateLimitInfo | null {
  const limit = headers.get("x-ratelimit-limit");
  const remaining = headers.get("x-ratelimit-remaining");
  const reset = headers.get("x-ratelimit-reset");
  const used = headers.get("x-ratelimit-used");
  const resource = headers.get("x-ratelimit-resource");

  if (!limit || !remaining || !reset) return null;

  return {
    limit: parseInt(limit, 10),
    remaining: parseInt(remaining, 10),
    resetAt: new Date(parseInt(reset, 10) * 1000),
    used: used ? parseInt(used, 10) : 0,
    resource: resource ?? "core",
  };
}

/** Generates a short correlation ID for request tracing */
function newCorrelationId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Exponential backoff with jitter — prevents thundering herd */
function backoffMs(attempt: number): number {
  const base = Math.min(1000 * 2 ** attempt, 30_000);
  const jitter = Math.random() * 0.3 * base;
  return base + jitter;
}

/** Sleeps for the given duration, respecting an optional AbortSignal */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

const RETRYABLE_CODES = new Set(["RATE_LIMITED", "SERVER_ERROR", "NETWORK_ERROR"]);

export class HttpClient {
  constructor(
    private readonly config: ResolvedConfig,
    private readonly logger: Logger,
  ) {}

  /**
   * Core request method.
   * Handles: auth, timeout, retry, logging, error normalisation.
   * Returns Result<T> — never throws.
   */
  async request<T>(opts: RequestOptions): Promise<Result<T>> {
    const correlationId = newCorrelationId();
    const startMs = Date.now();

    // Build URL with query params
    const url = new URL(`${this.config.baseUrl}${opts.path}`);
    if (opts.query) {
      for (const [key, val] of Object.entries(opts.query)) {
        if (val !== undefined) {
          url.searchParams.set(key, String(val));
        }
      }
    }

    const headers: Record<string, string> = {
      "Authorization": `Bearer ${this.config.token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": this.config.userAgent,
      "X-Correlation-Id": correlationId,
      ...opts.headers,
    };

    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    this.logger.debug({
      correlationId,
      method: opts.method,
      url: url.toString(),
    }, "request started");

    let lastError: GitHubApiError | null = null;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      // Timeout controller per attempt
      const timeoutController = new AbortController();
      const timeoutId = setTimeout(
        () => timeoutController.abort(),
        this.config.timeoutMs,
      );

      // Merge caller's signal with our timeout signal
      const signal = opts.signal
        ? AbortSignal.any([opts.signal, timeoutController.signal])
        : timeoutController.signal;

      try {
        const response = await fetch(url.toString(), {
          method: opts.method,
          headers,
          body: opts.body !== undefined ? JSON.stringify(opts.body) : null,
          signal,
        });

        clearTimeout(timeoutId);

        const rateLimit = parseRateLimitHeaders(response.headers);

        if (rateLimit) {
          this.logger.trace({ correlationId, rateLimit }, "rate limit info");

          // Auto-wait if we're about to hit the limit
          if (rateLimit.remaining === 0 && attempt < this.config.maxRetries) {
            const waitMs = rateLimit.resetAt.getTime() - Date.now() + 500;
            this.logger.warn(
              { correlationId, waitMs, resetAt: rateLimit.resetAt },
              "rate limit reached — waiting for reset",
            );
            await sleep(waitMs, opts.signal);
            continue;
          }
        }

        if (!response.ok) {
          const error = await normalizeHttpError(response, correlationId);
          const durationMs = Date.now() - startMs;

          // Retry transient errors
          if (error.retryHint && RETRYABLE_CODES.has(error.code) && attempt < this.config.maxRetries) {
            const delay = backoffMs(attempt);
            this.logger.warn(
              { correlationId, attempt, delay, errorCode: error.code },
              "retryable error — backing off",
            );
            await sleep(delay, opts.signal);
            lastError = error;
            continue;
          }

          this.logger.error(
            { correlationId, durationMs, status: response.status, errorCode: error.code },
            "request failed",
          );
          return { data: null, error };
        }

        // Success — parse JSON
        const data = response.status === 204 ? null : (await response.json()) as T;
        const durationMs = Date.now() - startMs;

        this.logger.info(
          { correlationId, durationMs, status: response.status, attempt },
          "request succeeded",
        );

        return { data: data as T, error: null };

      } catch (err) {
        clearTimeout(timeoutId);

        // Don't retry if caller cancelled
        if (err instanceof DOMException && err.name === "AbortError" && opts.signal?.aborted) {
          const error = normalizeNetworkError(err, correlationId);
          return { data: null, error };
        }

        const error = normalizeNetworkError(err, correlationId);

        if (attempt < this.config.maxRetries) {
          const delay = backoffMs(attempt);
          this.logger.warn(
            { correlationId, attempt, delay },
            "network error — retrying",
          );
          await sleep(delay, opts.signal);
          lastError = error;
          continue;
        }

        return { data: null, error };
      }
    }

    // Exhausted all retries
    return {
      data: null,
      error: lastError ?? new GitHubApiError({
        message: "Request failed after max retries",
        code: "UNKNOWN",
        correlationId,
      }),
    };
  }
}