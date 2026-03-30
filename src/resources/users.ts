import type { HttpClient } from "../core/http-client.js";
import type { Result } from "../types/index.js";
import { GitHubApiError } from "../types/index.js";
import { UserSchema } from "../schemas/users.js";
import type { User } from "../schemas/users.js";

function validationError(issues: string): GitHubApiError {
  return new GitHubApiError({
    message: `Response validation failed: ${issues}`,
    code: "UNKNOWN",
  });
}

export class UsersClient {
  constructor(private readonly http: HttpClient) {}

  async getAuthenticated(): Promise<Result<User>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: "/user",
    });
    if (result.error) return result as Result<User>;

    const parsed = UserSchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }

  async get(params: { username: string }): Promise<Result<User>> {
    const result = await this.http.request<unknown>({
      method: "GET",
      path: `/users/${params.username}`,
    });
    if (result.error) return result as Result<User>;

    const parsed = UserSchema.safeParse(result.data);
    if (!parsed.success) {
      return { data: null, error: validationError(parsed.error.message) };
    }
    return { data: parsed.data, error: null };
  }
}
