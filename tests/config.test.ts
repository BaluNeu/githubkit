import { describe, it, expect } from "vitest";
import { resolveConfig } from "../src/core/config.js";

describe("resolveConfig", () => {
  it("fills in all defaults", () => {
    const config = resolveConfig({ token: "ghp_test" });

    expect(config.token).toBe("ghp_test");
    expect(config.baseUrl).toBe("https://api.github.com");
    expect(config.logLevel).toBe("info");
    expect(config.maxRetries).toBe(3);
    expect(config.timeoutMs).toBe(10_000);
    expect(config.userAgent).toBe("githubkit/0.1.0");
  });

  it("respects user overrides", () => {
    const config = resolveConfig({
      token: "ghp_test",
      baseUrl: "https://github.example.com/api/v3",
      logLevel: "debug",
      maxRetries: 5,
      timeoutMs: 30_000,
      userAgent: "my-app/1.0",
    });

    expect(config.baseUrl).toBe("https://github.example.com/api/v3");
    expect(config.logLevel).toBe("debug");
    expect(config.maxRetries).toBe(5);
    expect(config.timeoutMs).toBe(30_000);
    expect(config.userAgent).toBe("my-app/1.0");
  });

  it("strips trailing slash from baseUrl", () => {
    const config = resolveConfig({
      token: "ghp_test",
      baseUrl: "https://github.example.com/api/v3/",
    });

    expect(config.baseUrl).toBe("https://github.example.com/api/v3");
  });
});
