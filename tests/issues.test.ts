import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "./setup.js";
import { createClient } from "../src/client.js";

const BASE = "https://api.github.com";

function makeGh() {
  return createClient({ token: "test-token", logLevel: "silent", maxRetries: 0 });
}

describe("IssuesClient", () => {
  it("get() returns a validated issue", async () => {
    const gh = makeGh();
    const result = await gh.issues.get({ owner: "octocat", repo: "Hello-World", issueNumber: 1 });

    expect(result.error).toBeNull();
    expect(result.data!.number).toBe(1);
    expect(result.data!.title).toBe("Found a bug");
    expect(result.data!.state).toBe("open");
  });

  it("list() returns an array of issues", async () => {
    const gh = makeGh();
    const result = await gh.issues.list({ owner: "octocat", repo: "Hello-World" });

    expect(result.error).toBeNull();
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.data!.length).toBeGreaterThan(0);
  });

  it("list() passes filter params", async () => {
    let capturedUrl = "";
    server.use(
      http.get(`${BASE}/repos/:owner/:repo/issues`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json([]);
      }),
    );

    const gh = makeGh();
    await gh.issues.list({
      owner: "octocat",
      repo: "Hello-World",
      state: "closed",
      sort: "updated",
      direction: "asc",
      page: 3,
      perPage: 25,
    });

    const url = new URL(capturedUrl);
    expect(url.searchParams.get("state")).toBe("closed");
    expect(url.searchParams.get("sort")).toBe("updated");
    expect(url.searchParams.get("direction")).toBe("asc");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("per_page")).toBe("25");
  });

  it("create() sends body and returns issue", async () => {
    const gh = makeGh();
    const result = await gh.issues.create({
      owner: "octocat",
      repo: "Hello-World",
      title: "New issue",
      body: "Description here",
    });

    expect(result.error).toBeNull();
    expect(result.data!.title).toBe("New issue");
  });

  it("get() returns error on 404", async () => {
    server.use(
      http.get(`${BASE}/repos/:owner/:repo/issues/:number`, () => {
        return HttpResponse.json({ message: "Not Found" }, { status: 404 });
      }),
    );

    const gh = makeGh();
    const result = await gh.issues.get({ owner: "octocat", repo: "Hello-World", issueNumber: 999 });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("NOT_FOUND");
  });

  it("get() returns validation error on bad shape", async () => {
    server.use(
      http.get(`${BASE}/repos/:owner/:repo/issues/:number`, () => {
        return HttpResponse.json({ garbage: true });
      }),
    );

    const gh = makeGh();
    const result = await gh.issues.get({ owner: "octocat", repo: "Hello-World", issueNumber: 1 });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("UNKNOWN");
    expect(result.error!.message).toContain("validation");
  });
});
