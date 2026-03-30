import type { HttpClient } from "../core/http-client.js";
import type { Result } from "../types/index.js";
import { GitHubApiError } from "../types/index.js";
import { PullRequestSchema, PullRequestListItemSchema } from "../schemas/pulls.js";
import type { PullRequest } from "../schemas/pulls.js";

function validationError(issues: string): GitHubApiError {
  return new GitHubApiError({
    message: `Response validation failed: ${issues}`,
    code: "UNKNOWN",
  });
}

export class PullsClient {
  constructor(private readonly http: HttpClient) {}

  async get(params: { owner: string; repo: string; pullNumber: number }): Promise<Result<PullRequest>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/repos/${params.owner}/${params.repo}/pulls/${params.pullNumber}`,
    });
    if (result.error) return result as Result<PullRequest>;

    const parsed = PullRequestSchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }

  async list(params: {
    owner: string;
    repo: string;
    state?: "open" | "closed" | "all";
    sort?: "created" | "updated" | "popularity" | "long-running";
    direction?: "asc" | "desc";
    head?: string;
    base?: string;
    page?: number;
    perPage?: number;
  }): Promise<Result<PullRequest[]>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/repos/${params.owner}/${params.repo}/pulls`,
      query: {
        state: params.state,
        sort: params.sort,
        direction: params.direction,
        head: params.head,
        base: params.base,
        page: params.page,
        per_page: params.perPage,
      },
    });
    if (result.error) return result as Result<PullRequest[]>;

    const items = Array.isArray(result.data) ? result.data : [];
    const parsed = items.map((item) => PullRequestListItemSchema.safeParse(item));
    const failed = parsed.find((r) => !r.success);
    if (failed && !failed.success) {
      return { data: null, error: validationError(failed.error.message) };
    }
    return { data: parsed.map((r) => (r as { success: true; data: PullRequest }).data), error: null };
  }
}
