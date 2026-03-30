# CLAUDE.md — githubkit

## Project Overview

TypeScript SDK for the GitHub REST API. Wraps `fetch` with auth, retry, rate-limit handling, structured logging, and a `Result<T>` return type (never throws).

## Tech Stack

- **Language:** TypeScript (strict mode, ES2022 target, NodeNext modules)
- **Build:** tsup (dual ESM/CJS output with declarations)
- **Test:** vitest + msw (mock service worker for HTTP mocking)
- **Lint:** eslint with @typescript-eslint
- **Logging:** pino (structured JSON, token redaction)
- **Validation:** zod (declared dep, not yet used in source)

## Project Structure

```
src/
  index.ts          # Public API surface (re-exports)
  client.ts         # createClient() factory — sole entry point
  types/index.ts    # All types, interfaces, GitHubApiError class
  core/
    config.ts       # resolveConfig() — merges user config with defaults
    logger.ts       # createLogger() — pino with token redaction
    errors.ts       # normalizeHttpError/normalizeNetworkError
    http-client.ts  # HttpClient class — fetch, retry, timeout, rate-limit
```

## Key Patterns

- **Result type:** All SDK methods return `Result<T>` (`{ data, error }`) — no exceptions leak to callers.
- **Error codes:** Typed `GitHubErrorCode` union (`NOT_FOUND`, `RATE_LIMITED`, etc.) for discriminated handling.
- **Retry with backoff:** Exponential backoff + jitter on 429/5xx/network errors, max 3 retries by default.
- **Rate-limit aware:** Parses `x-ratelimit-*` headers; auto-waits when remaining hits 0.
- **Correlation IDs:** Every request gets a random ID for tracing through logs.
- **AbortSignal support:** Caller can cancel requests; timeout is per-attempt via `AbortController`.
- **Config resolution:** Defaults are centralized in `core/config.ts`.

## Commands

```bash
npm run build        # Build with tsup
npm run dev          # Build in watch mode
npm run typecheck    # tsc --noEmit
npm run lint         # eslint src
npm run test         # vitest run
npm run test:watch   # vitest (watch mode)
npm run test:coverage # vitest with coverage
```

## Conventions

- Use `.js` extensions in all TypeScript imports (NodeNext module resolution).
- All exports go through `src/index.ts` — keep the public API surface minimal.
- Internal modules (`core/*`) are never imported directly by consumers.
- Strict tsconfig: `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noImplicitReturns`.
- No exceptions in public API — always return `Result<T>`.
