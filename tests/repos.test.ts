import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "./setup.js";
import { createClient } from "../src/client.js";

const BASE = "https://api.github.com";

function makeGh() {
  return createClient({ token: "test-token", logLevel: "silent", maxRetries: 0 });
}

describe("ReposClient", () => {
  it("get() returns a validated repository", async () => {
    const gh = makeGh();
    const result = await gh.repos.get({ owner: "octocat", repo: "Hello-World" });

    expect(result.error).toBeNull();
    expect(result.data).not.toBeNull();
    expect(result.data!.full_name).toBe("octocat/Hello-World");
    expect(result.data!.owner.login).toBe("octocat");
  });

  it("list() returns an array of repositories", async () => {
    const gh = makeGh();
    const result = await gh.repos.list({ owner: "octocat" });

    expect(result.error).toBeNull();
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data!.length).toBeGreaterThan(0);
    expect(result.data![0]!.name).toBe("Hello-World");
  });

  it("list() passes pagination params", async () => {
    let capturedUrl = "";
    server.use(
      http.get(`${BASE}/users/:owner/repos`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json([]);
      }),
    );

    const gh = makeGh();
    await gh.repos.list({ owner: "octocat", page: 2, perPage: 5 });

    const url = new URL(capturedUrl);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("5");
  });

  it("listForAuthenticatedUser() returns repos", async () => {
    const gh = makeGh();
    const result = await gh.repos.listForAuthenticatedUser();

    expect(result.error).toBeNull();
    expect(result.data!.length).toBeGreaterThan(0);
  });

  it("create() sends body and returns repo", async () => {
    const gh = makeGh();
    const result = await gh.repos.create({ name: "new-repo", private: true });

    expect(result.error).toBeNull();
    expect(result.data!.name).toBe("new-repo");
  });

  it("update() sends PATCH and returns repo", async () => {
    const gh = makeGh();
    const result = await gh.repos.update({
      owner: "octocat",
      repo: "Hello-World",
      description: "Updated description",
    });

    expect(result.error).toBeNull();
    expect(result.data).not.toBeNull();
  });

  it("delete() returns null data on success", async () => {
    const gh = makeGh();
    const result = await gh.repos.delete({ owner: "octocat", repo: "Hello-World" });

    expect(result.error).toBeNull();
    expect(result.data).toBeNull();
  });

  it("get() returns error on 404", async () => {
    server.use(
      http.get(`${BASE}/repos/:owner/:repo`, () => {
        return HttpResponse.json({ message: "Not Found" }, { status: 404 });
      }),
    );

    const gh = makeGh();
    const result = await gh.repos.get({ owner: "octocat", repo: "nonexistent" });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("NOT_FOUND");
  });

  it("get() returns validation error on malformed response", async () => {
    server.use(
      http.get(`${BASE}/repos/:owner/:repo`, () => {
        return HttpResponse.json({ unexpected: "shape" });
      }),
    );

    const gh = makeGh();
    const result = await gh.repos.get({ owner: "octocat", repo: "Hello-World" });

    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
    expect(result.error!.code).toBe("UNKNOWN");
    expect(result.error!.message).toContain("validation");
  });
});
