import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "./setup.js";
import { createClient } from "../src/client.js";

const BASE = "https://api.github.com";

function makeGh() {
  return createClient({ token: "test-token", logLevel: "silent", maxRetries: 0 });
}

describe("UsersClient", () => {
  it("getAuthenticated() returns the current user", async () => {
    const gh = makeGh();
    const result = await gh.users.getAuthenticated();

    expect(result.error).toBeNull();
    expect(result.data!.login).toBe("octocat");
    expect(result.data!.name).toBe("monalisa octocat");
    expect(result.data!.public_repos).toBe(2);
  });

  it("get() returns a user by username", async () => {
    const gh = makeGh();
    const result = await gh.users.get({ username: "torvalds" });

    expect(result.error).toBeNull();
    expect(result.data!.login).toBe("torvalds");
  });

  it("get() returns error on 404", async () => {
    server.use(
      http.get(`${BASE}/users/:username`, () => {
        return HttpResponse.json({ message: "Not Found" }, { status: 404 });
      }),
    );

    const gh = makeGh();
    const result = await gh.users.get({ username: "nonexistent-user" });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("NOT_FOUND");
  });

  it("getAuthenticated() returns UNAUTHORIZED on 401", async () => {
    server.use(
      http.get(`${BASE}/user`, () => {
        return HttpResponse.json({ message: "Bad credentials" }, { status: 401 });
      }),
    );

    const gh = makeGh();
    const result = await gh.users.getAuthenticated();

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("UNAUTHORIZED");
  });

  it("get() returns validation error on bad shape", async () => {
    server.use(
      http.get(`${BASE}/users/:username`, () => {
        return HttpResponse.json({ not_a_user: true });
      }),
    );

    const gh = makeGh();
    const result = await gh.users.get({ username: "octocat" });

    expect(result.data).toBeNull();
    expect(result.error!.code).toBe("UNKNOWN");
    expect(result.error!.message).toContain("validation");
  });
});
