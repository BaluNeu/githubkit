import type { HttpClient } from "../core/http-client.js";
import type { Result } from "../types/index.js";
import { GitHubApiError } from "../types/index.js";
import { RepositorySchema, RepositoryListItemSchema } from "../schemas/repos.js";
import type { Repository } from "../schemas/repos.js";

function validationError(issues: string, correlationId?: string): GitHubApiError {
  return new GitHubApiError({
    message: `Response validation failed: ${issues}`,
    code: "UNKNOWN",
    correlationId,
  });
}

export class ReposClient {
  constructor(private readonly http: HttpClient) {}

  async get(params: { owner: string; repo: string }): Promise<Result<Repository>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/repos/${params.owner}/${params.repo}`,
    });
    if (result.error) return result as Result<Repository>;

    const parsed = RepositorySchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }

  async list(params: { owner: string; page?: number; perPage?: number }): Promise<Result<Repository[]>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/users/${params.owner}/repos`,
      query: {
        page: params.page,
        per_page: params.perPage,
      },
    });
    if (result.error) return result as Result<Repository[]>;

    const items = Array.isArray(result.data) ? result.data : [];
    const parsed = items.map((item) => RepositoryListItemSchema.safeParse(item));
    const failed = parsed.find((r) => !r.success);
    if (failed && !failed.success) {
      return { data: null, error: validationError(failed.error.message) };
    }
    return { data: parsed.map((r) => (r as { success: true; data: Repository }).data), error: null };
  }

  async listForAuthenticatedUser(params?: {
    page?: number;
    perPage?: number;
    sort?: "created" | "updated" | "pushed" | "full_name";
    direction?: "asc" | "desc";
  }): Promise<Result<Repository[]>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: "/user/repos",
      query: {
        page: params?.page,
        per_page: params?.perPage,
        sort: params?.sort,
        direction: params?.direction,
      },
    });
    if (result.error) return result as Result<Repository[]>;

    const items = Array.isArray(result.data) ? result.data : [];
    const parsed = items.map((item) => RepositoryListItemSchema.safeParse(item));
    const failed = parsed.find((r) => !r.success);
    if (failed && !failed.success) {
      return { data: null, error: validationError(failed.error.message) };
    }
    return { data: parsed.map((r) => (r as { success: true; data: Repository }).data), error: null };
  }

  async create(params: {
    name: string;
    description?: string;
    private?: boolean;
    autoInit?: boolean;
  }): Promise<Result<Repository>> {
    const result = await this.http.request<unknown>({
      method: "POST",
      path: "/user/repos",
      body: {
        name: params.name,
        description: params.description,
        private: params.private,
        auto_init: params.autoInit,
      },
    });
    if (result.error) return result as Result<Repository>;

    const parsed = RepositorySchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }

  async update(params: {
    owner: string;
    repo: string;
    name?: string;
    description?: string;
    private?: boolean;
    archived?: boolean;
    defaultBranch?: string;
  }): Promise<Result<Repository>> {
    const { owner, repo, defaultBranch, ...rest } = params;
    const body: Record<string, unknown> = { ...rest };
    if (defaultBranch !== undefined) {
      body["default_branch"] = defaultBranch;
    }
    // Remove owner/repo from body if they leaked in
    delete body["owner"];
    delete body["repo"];

    const result = await this.http.request<unknown>({
      method: "PATCH",
      path: `/repos/${owner}/${repo}`,
      body,
    });
    if (result.error) return result as Result<Repository>;

    const parsed = RepositorySchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }

  async delete(params: { owner: string; repo: string }): Promise<Result<null>> {
    return await this.http.request<null>({
      method: "DELETE",
      path: `/repos/${params.owner}/${params.repo}`,
    });
  }
}
