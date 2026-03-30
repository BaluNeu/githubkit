import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "./setup.js";
import { HttpClient } from "../src/core/http-client.js";
import { resolveConfig } from "../src/core/config.js";
import { createLogger } from "../src/core/logger.js";

const BASE = "https://api.github.com";

function makeClient(overrides?: { maxRetries?: number; timeoutMs?: number }) {
  const config = resolveConfig({
    token: "test-token",
    logLevel: "silent",
    ...overrides,
  });
  const logger = createLogger(config);
  return new HttpClient(config, logger);
}

describe("HttpClient", () => {
  describe("successful requests", () => {
    it("makes a GET request and returns data", async () => {
      server.use(
        http.get(`${BASE}/test`, () => {
          return HttpResponse.json({ message: "hello" });
        }),
      );

      const client = makeClient();
      const result = await client.request({ method: "GET", path: "/test" });

      expect(result.error).toBeNull();
      expect(result.data).toEqual({ message: "hello" });
    });

    it("sends auth and custom headers", async () => {
      let capturedHeaders: Record<string, string> = {};

      server.use(
        http.get(`${BASE}/headers-test`, ({ request }) => {
          capturedHeaders = Object.fromEntries(request.headers.entries());
          return HttpResponse.json({ ok: true });
        }),
      );

      const client = makeClient();
      await client.request({ method: "GET", path: "/headers-test" });

      expect(capturedHeaders["authorization"]).toBe("Bearer test-token");
      expect(capturedHeaders["accept"]).toBe("application/vnd.github+json");
      expect(capturedHeaders["x-github-api-version"]).toBe("2022-11-28");
    });

    it("sends query parameters", async () => {
      let capturedUrl = "";

      server.use(
        http.get(`${BASE}/query-test`, ({ request }) => {
          capturedUrl = request.url;
          return HttpResponse.json({ ok: true });
        }),
      );

      const client = makeClient();
      await client.request({
        method: "GET",
        path: "/query-test",
        query: { page: 2, per_page: 10, empty: undefined },
      });

      const url = new URL(capturedUrl);
      expect(url.searchParams.get("page")).toBe("2");
      expect(url.searchParams.get("per_page")).toBe("10");
      expect(url.searchParams.has("empty")).toBe(false);
    });

    it("sends JSON body for POST requests", async () => {
      let capturedBody: unknown = null;

      server.use(
        http.post(`${BASE}/body-test`, async ({ request }) => {
          capturedBody = await request.json();
          return HttpResponse.json({ id: 1 }, { status: 201 });
        }),
      );

      const client = makeClient();
      const result = await client.request({
        method: "POST",
        path: "/body-test",
        body: { name: "test-repo" },
      });

      expect(result.error).toBeNull();
      expect(capturedBody).toEqual({ name: "test-repo" });
    });

    it("returns null data for 204 responses", async () => {
      server.use(
        http.delete(`${BASE}/no-content`, () => {
          return new HttpResponse(null, { status: 204 });
        }),
      );

      const client = makeClient();
      const result = await client.request({ method: "DELETE", path: "/no-content" });

      expect(result.error).toBeNull();
      expect(result.data).toBeNull();
    });
  });

  describe("error handling", () => {
    it("returns NOT_FOUND for 404", async () => {
      server.use(
        http.get(`${BASE}/missing`, () => {
          return HttpResponse.json(
            { message: "Not Found", documentation_url: "https://docs.github.com" },
            { status: 404 },
          );
        }),
      );

      const client = makeClient({ maxRetries: 0 });
      const result = await client.request({ method: "GET", path: "/missing" });

      expect(result.data).toBeNull();
      expect(result.error).not.toBeNull();
      expect(result.error!.code).toBe("NOT_FOUND");
      expect(result.error!.status).toBe(404);
      expect(result.error!.message).toBe("Not Found");
      expect(result.error!.docsUrl).toBe("https://docs.github.com");
    });

    it("returns UNAUTHORIZED for 401", async () => {
      server.use(
        http.get(`${BASE}/unauth`, () => {
          return HttpResponse.json({ message: "Bad credentials" }, { status: 401 });
        }),
      );

      const client = makeClient({ maxRetries: 0 });
      const result = await client.request({ method: "GET", path: "/unauth" });

      expect(result.error!.code).toBe("UNAUTHORIZED");
      expect(result.error!.status).toBe(401);
    });

    it("returns FORBIDDEN for 403", async () => {
      server.use(
        http.get(`${BASE}/forbidden`, () => {
          return HttpResponse.json({ message: "Forbidden" }, { status: 403 });
        }),
      );

      const client = makeClient({ maxRetries: 0 });
      const result = await client.request({ method: "GET", path: "/forbidden" });

      expect(result.error!.code).toBe("FORBIDDEN");
    });

    it("returns UNPROCESSABLE for 422", async () => {
      server.use(
        http.post(`${BASE}/invalid`, () => {
          return HttpResponse.json({ message: "Validation Failed" }, { status: 422 });
        }),
      );

      const client = makeClient({ maxRetries: 0 });
      const result = await client.request({ method: "POST", path: "/invalid", body: {} });

      expect(result.error!.code).toBe("UNPROCESSABLE");
      expect(result.error!.status).toBe(422);
    });

    it("returns SERVER_ERROR for 500", async () => {
      server.use(
        http.get(`${BASE}/server-err`, () => {
          return HttpResponse.json({ message: "Internal Server Error" }, { status: 500 });
        }),
      );

      const client = makeClient({ maxRetries: 0 });
      const result = await client.request({ method: "GET", path: "/server-err" });

      expect(result.error!.code).toBe("SERVER_ERROR");
      expect(result.error!.retryHint).toBe(true);
    });
  });

  describe("retry behavior", () => {
    it("retries on 500 and succeeds", async () => {
      let attempt = 0;

      server.use(
        http.get(`${BASE}/retry-ok`, () => {
          attempt++;
          if (attempt < 2) {
            return HttpResponse.json({ message: "Server Error" }, { status: 500 });
          }
          return HttpResponse.json({ recovered: true });
        }),
      );

      const client = makeClient({ maxRetries: 3 });
      const result = await client.request({ method: "GET", path: "/retry-ok" });

      expect(result.error).toBeNull();
      expect(result.data).toEqual({ recovered: true });
      expect(attempt).toBe(2);
    });

    it("exhausts retries and returns last error", async () => {
      let attempts = 0;

      server.use(
        http.get(`${BASE}/always-fail`, () => {
          attempts++;
          return HttpResponse.json({ message: "Server Error" }, { status: 500 });
        }),
      );

      const client = makeClient({ maxRetries: 2 });
      const result = await client.request({ method: "GET", path: "/always-fail" });

      expect(result.error).not.toBeNull();
      expect(result.error!.code).toBe("SERVER_ERROR");
      // 1 initial + 2 retries = 3 total
      expect(attempts).toBe(3);
    });

    it("does not retry 404 errors", async () => {
      let attempts = 0;

      server.use(
        http.get(`${BASE}/no-retry-404`, () => {
          attempts++;
          return HttpResponse.json({ message: "Not Found" }, { status: 404 });
        }),
      );

      const client = makeClient({ maxRetries: 3 });
      const result = await client.request({ method: "GET", path: "/no-retry-404" });

      expect(result.error!.code).toBe("NOT_FOUND");
      expect(attempts).toBe(1);
    });

    it("retries on 429 rate limited", async () => {
      let attempt = 0;

      server.use(
        http.get(`${BASE}/rate-limited`, () => {
          attempt++;
          if (attempt < 2) {
            return HttpResponse.json(
              { message: "rate limit exceeded" },
              {
                status: 429,
                headers: {
                  "x-ratelimit-limit": "60",
                  "x-ratelimit-remaining": "0",
                  "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 1),
                  "x-ratelimit-used": "60",
                  "x-ratelimit-resource": "core",
                },
              },
            );
          }
          return HttpResponse.json({ ok: true });
        }),
      );

      const client = makeClient({ maxRetries: 3 });
      const result = await client.request({ method: "GET", path: "/rate-limited" });

      expect(result.error).toBeNull();
      expect(result.data).toEqual({ ok: true });
    });
  });

  describe("timeout", () => {
    it("times out slow requests", async () => {
      server.use(
        http.get(`${BASE}/slow`, async () => {
          await new Promise((r) => setTimeout(r, 5000));
          return HttpResponse.json({ ok: true });
        }),
      );

      const client = makeClient({ maxRetries: 0, timeoutMs: 100 });
      const result = await client.request({ method: "GET", path: "/slow" });

      expect(result.error).not.toBeNull();
      expect(result.error!.code).toBe("TIMEOUT");
    });
  });

  describe("abort signal", () => {
    it("respects caller AbortSignal", async () => {
      server.use(
        http.get(`${BASE}/abortable`, async () => {
          await new Promise((r) => setTimeout(r, 5000));
          return HttpResponse.json({ ok: true });
        }),
      );

      const controller = new AbortController();
      const client = makeClient({ maxRetries: 0 });

      // Abort after 50ms
      setTimeout(() => controller.abort(), 50);

      const result = await client.request({
        method: "GET",
        path: "/abortable",
        signal: controller.signal,
      });

      expect(result.error).not.toBeNull();
      // Caller abort → NETWORK_ERROR or TIMEOUT
      expect(["NETWORK_ERROR", "TIMEOUT"]).toContain(result.error!.code);
    });
  });

  describe("rate limit auto-wait", () => {
    it("waits when remaining is 0 then succeeds", async () => {
      let attempt = 0;

      server.use(
        http.get(`${BASE}/rate-wait`, () => {
          attempt++;
          if (attempt === 1) {
            return HttpResponse.json({ partial: true }, {
              headers: {
                "x-ratelimit-limit": "60",
                "x-ratelimit-remaining": "0",
                "x-ratelimit-reset": String(Math.floor(Date.now() / 1000)),
                "x-ratelimit-used": "60",
                "x-ratelimit-resource": "core",
              },
            });
          }
          return HttpResponse.json({ done: true }, {
            headers: {
              "x-ratelimit-limit": "60",
              "x-ratelimit-remaining": "59",
              "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
              "x-ratelimit-used": "1",
              "x-ratelimit-resource": "core",
            },
          });
        }),
      );

      const client = makeClient({ maxRetries: 3 });
      const result = await client.request({ method: "GET", path: "/rate-wait" });

      expect(result.error).toBeNull();
      expect(result.data).toEqual({ done: true });
      expect(attempt).toBeGreaterThanOrEqual(2);
    });
  });
});
