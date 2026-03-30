import { resolveConfig } from "./core/config.js";
import { createLogger } from "./core/logger.js";
import { HttpClient } from "./core/http-client.js";
import { ReposClient } from "./resources/repos.js";
import { IssuesClient } from "./resources/issues.js";
import { PullsClient } from "./resources/pulls.js";
import { UsersClient } from "./resources/users.js";
import type { GitHubClientConfig } from "./types/index.js";

/**
 * The one public entry point.
 * Callers never touch HttpClient, Logger, or ResolvedConfig directly.
 *
 * @example
 * const gh = createClient({ token: process.env.GITHUB_TOKEN! });
 * const { data, error } = await gh.repos.get({ owner: 'octocat', repo: 'hello-world' });
 */
export function createClient(config: GitHubClientConfig) {
  const resolved = resolveConfig(config);
  const logger = createLogger(resolved);
  const http = new HttpClient(resolved, logger);

  return {
    /** Exposes the raw http client for advanced use */
    _http: http,
    /** Exposes resolved config for debugging */
    _config: resolved,
    /** Repository operations */
    repos: new ReposClient(http),
    /** Issue operations */
    issues: new IssuesClient(http),
    /** Pull request operations */
    pulls: new PullsClient(http),
    /** User operations */
    users: new UsersClient(http),
  };
}

export type GitHubClient = ReturnType<typeof createClient>;