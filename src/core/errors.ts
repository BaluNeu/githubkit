import { GitHubApiError, type GitHubErrorCode } from "../types/index.js";

/** Maps HTTP status codes to our typed error codes */
function statusToCode(status: number): GitHubErrorCode {
  switch (status) {
    case 401: return "UNAUTHORIZED";
    case 403: return "FORBIDDEN";
    case 404: return "NOT_FOUND";
    case 422: return "UNPROCESSABLE";
    case 429: return "RATE_LIMITED";
    default:
      if (status >= 500) return "SERVER_ERROR";
      return "UNKNOWN";
  }
}

/** Statuses that are safe to retry */
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

interface GitHubErrorBody {
  message?: string;
  documentation_url?: string;
}

/**
 * Normalises any HTTP response into a GitHubApiError.
 * Called by HttpClient — never by resource clients directly.
 */
export async function normalizeHttpError(
  response: Response,
  correlationId: string,
): Promise<GitHubApiError> {
  let body: GitHubErrorBody = {};

  try {
    body = (await response.json()) as GitHubErrorBody;
  } catch {
    // Body wasn't JSON — that's fine, we still have status
  }

  const status = response.status;
  const code = statusToCode(status);

  return new GitHubApiError({
    message: body.message ?? `GitHub API error: ${status} ${response.statusText}`,
    code,
    status,
    docsUrl: body.documentation_url,
    retryHint: RETRYABLE_STATUSES.has(status),
    correlationId,
  });
}

/** Wraps a network/fetch error (no response available) */
export function normalizeNetworkError(
  err: unknown,
  correlationId: string,
): GitHubApiError {
  const isTimeout =
    err instanceof Error && err.name === "AbortError";

  return new GitHubApiError({
    message: isTimeout
      ? "Request timed out"
      : `Network error: ${err instanceof Error ? err.message : String(err)}`,
    code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
    retryHint: true,
    correlationId,
  });
}