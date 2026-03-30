import type { HttpClient } from "../core/http-client.js";
import type { Result } from "../types/index.js";
import { GitHubApiError } from "../types/index.js";
import { IssueSchema, IssueListItemSchema } from "../schemas/issues.js";
import type { Issue } from "../schemas/issues.js";

function validationError(issues: string): GitHubApiError {
  return new GitHubApiError({
    message: `Response validation failed: ${issues}`,
    code: "UNKNOWN",
  });
}

export class IssuesClient {
  constructor(private readonly http: HttpClient) {}

  async get(params: { owner: string; repo: string; issueNumber: number }): Promise<Result<Issue>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/repos/${params.owner}/${params.repo}/issues/${params.issueNumber}`,
    });
    if (result.error) return result as Result<Issue>;

    const parsed = IssueSchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }

  async list(params: {
    owner: string;
    repo: string;
    state?: "open" | "closed" | "all";
    sort?: "created" | "updated" | "comments";
    direction?: "asc" | "desc";
    page?: number;
    perPage?: number;
  }): Promise<Result<Issue[]>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/repos/${params.owner}/${params.repo}/issues`,
      query: {
        state: params.state,
        sort: params.sort,
        direction: params.direction,
        page: params.page,
        per_page: params.perPage,
      },
    });
    if (result.error) return result as Result<Issue[]>;

    const items = Array.isArray(result.data) ? result.data : [];
    const parsed = items.map((item) => IssueListItemSchema.safeParse(item));
    const failed = parsed.find((r) => !r.success);
    if (failed && !failed.success) {
      return { data: null, error: validationError(failed.error.message) };
    }
    return { data: parsed.map((r) => (r as { success: true; data: Issue }).data), error: null };
  }

  async create(params: {
    owner: string;
    repo: string;
    title: string;
    body?: string;
    labels?: string[];
    assignees?: string[];
    milestone?: number;
  }): Promise<Result<Issue>> {
    const { owner, repo, ...body } = params;
    const result = await this.http.request<unknown>({
      method: "POST",
      path: `/repos/${owner}/${repo}/issues`,
      body,
    });
    if (result.error) return result as Result<Issue>;

    const parsed = IssueSchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }
}
