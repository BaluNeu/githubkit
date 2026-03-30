import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "./setup.js";
import { createClient } from "../src/client.js";

const BASE = "https://api.github.com";

function makeGh() {
  return createClient({ token: "test-token", logLevel: "silent", maxRetries: 0 });
}

describe("PullsClient", () => {
  it("get() returns a validated pull request", async () => {
    const gh = makeGh();
    const result = await gh.pulls.get({ owner: "octocat", repo: "Hello-World", pullNumber: 1 });

    expect(result.error).toBeNull();
    expect(result.data!.number).toBe(1);
    expect(result.data!.title).toBe("Amazing new feature");
    expect(result.data!.head.ref).toBe("new-topic");
    expect(result.data!.base.ref).toBe("main");
  });

  it("list() returns an array of pull requests", async () => {
    const gh = makeGh();
    const result = await gh.pulls.list({ owner: "octocat", repo: "Hello-World" });

    expect(result.error).toBeNull();
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data!.length).toBeGreaterThan(0);
  });

  it("list() passes filter params", async () => {
    let capturedUrl = "";
    server.use(
      http.get(`${BASE}/repos/:owner/:repo/pulls`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json([]);
      }),
    );

    const gh = makeGh();
    await gh.pulls.list({
      owner: "octocat",
      repo: "Hello-World",
      state: "closed",
      sort: "updated",
      direction: "desc",
      head: "octocat:feature",
      base: "main",
      page: 1,
      perPage: 50,
    });

    const url = new URL(capturedUrl);
    expect(url.searchParams.get("state")).toBe("closed");
    expect(url.searchParams.get("sort")).toBe("updated");
    expect(url.searchParams.get("head")).toBe("octocat:feature");
    expect(url.searchParams.get("base")).toBe("main");
  });

  it("get() returns error on 404", async () => {
    server.use(
      http.get(`${BASE}/repos/:owner/:repo/pulls/:number`, () => {
        return HttpResponse.json({ message: "Not Found" }, { status: 404 });
      }),
    );

    const gh = makeGh();
    const result = await gh.pulls.get({ owner: "octocat", repo: "Hello-World", pullNumber: 999 });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("NOT_FOUND");
  });

  it("get() returns validation error on bad shape", async () => {
    server.use(
      http.get(`${BASE}/repos/:owner/:repo/pulls/:number`, () => {
        return HttpResponse.json({ wrong: "data" });
      }),
    );

    const gh = makeGh();
    const result = await gh.pulls.get({ owner: "octocat", repo: "Hello-World", pullNumber: 1 });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("UNKNOWN");
    expect(result.error!.message).toContain("validation");
  });
});
