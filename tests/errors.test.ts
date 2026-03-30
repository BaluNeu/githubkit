import { describe, it, expect } from "vitest";
import { GitHubApiError } from "../src/types/index.js";
import { normalizeHttpError, normalizeNetworkError } from "../src/core/errors.js";

describe("normalizeHttpError", () => {
  function mockResponse(status: number, body: object, statusText = ""): Response {
    return new Response(JSON.stringify(body), {
      status,
      statusText,
      headers: { "Content-Type": "application/json" },
    });
  }

  it("maps 401 to UNAUTHORIZED", async () => {
    const err = await normalizeHttpError(mockResponse(401, { message: "Bad credentials" }), "test-id");
    expect(err).toBeInstanceOf(GitHubApiError);
    expect(err.code).toBe("UNAUTHORIZED");
    expect(err.status).toBe(401);
    expect(err.message).toBe("Bad credentials");
    expect(err.correlationId).toBe("test-id");
  });

  it("maps 403 to FORBIDDEN", async () => {
    const err = await normalizeHttpError(mockResponse(403, { message: "Forbidden" }), "id");
    expect(err.code).toBe("FORBIDDEN");
  });

  it("maps 404 to NOT_FOUND", async () => {
    const err = await normalizeHttpError(mockResponse(404, { message: "Not Found" }), "id");
    expect(err.code).toBe("NOT_FOUND");
    expect(err.retryHint).toBe(false);
  });

  it("maps 422 to UNPROCESSABLE", async () => {
    const err = await normalizeHttpError(mockResponse(422, { message: "Validation Failed" }), "id");
    expect(err.code).toBe("UNPROCESSABLE");
  });

  it("maps 429 to RATE_LIMITED with retryHint", async () => {
    const err = await normalizeHttpError(mockResponse(429, { message: "rate limit exceeded" }), "id");
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.retryHint).toBe(true);
  });

  it("maps 500 to SERVER_ERROR with retryHint", async () => {
    const err = await normalizeHttpError(mockResponse(500, { message: "Internal" }), "id");
    expect(err.code).toBe("SERVER_ERROR");
    expect(err.retryHint).toBe(true);
  });

  it("maps 502 to SERVER_ERROR", async () => {
    const err = await normalizeHttpError(mockResponse(502, {}), "id");
    expect(err.code).toBe("SERVER_ERROR");
  });

  it("maps 503 to SERVER_ERROR", async () => {
    const err = await normalizeHttpError(mockResponse(503, {}), "id");
    expect(err.code).toBe("SERVER_ERROR");
  });

  it("maps unknown status to UNKNOWN", async () => {
    const err = await normalizeHttpError(mockResponse(418, { message: "I'm a teapot" }), "id");
    expect(err.code).toBe("UNKNOWN");
    expect(err.retryHint).toBe(false);
  });

  it("extracts documentation_url", async () => {
    const err = await normalizeHttpError(
      mockResponse(404, { message: "Not Found", documentation_url: "https://docs.github.com" }),
      "id",
    );
    expect(err.docsUrl).toBe("https://docs.github.com");
  });

  it("handles non-JSON response body", async () => {
    const response = new Response("Not JSON", { status: 500, statusText: "Internal Server Error" });
    const err = await normalizeHttpError(response, "id");
    expect(err.code).toBe("SERVER_ERROR");
    expect(err.message).toContain("500");
  });
});

describe("normalizeNetworkError", () => {
  it("detects AbortError as TIMEOUT", () => {
    const abort = new DOMException("Aborted", "AbortError");
    const err = normalizeNetworkError(abort, "id");
    expect(err.code).toBe("TIMEOUT");
    expect(err.message).toBe("Request timed out");
    expect(err.retryHint).toBe(true);
  });

  it("wraps generic Error as NETWORK_ERROR", () => {
    const err = normalizeNetworkError(new Error("fetch failed"), "id");
    expect(err.code).toBe("NETWORK_ERROR");
    expect(err.message).toContain("fetch failed");
    expect(err.retryHint).toBe(true);
  });

  it("wraps non-Error values as NETWORK_ERROR", () => {
    const err = normalizeNetworkError("string error", "id");
    expect(err.code).toBe("NETWORK_ERROR");
    expect(err.message).toContain("string error");
  });
});
