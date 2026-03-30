[![CI](https://github.com/BaluNeu/githubkit/actions/workflows/ci.yml/badge.svg)](https://github.com/BaluNeu/githubkit/actions/workflows/ci.yml)

# githubkit

Production-quality TypeScript SDK for the GitHub REST API.

## Features

- **Result type** — all methods return `Result<T>` (`{ data, error }`), never throws
- **Typed error codes** — discriminated `GitHubErrorCode` union for precise error handling
- **Retry with backoff** — exponential backoff + jitter on 429/5xx/network errors
- **Rate-limit aware** — parses `x-ratelimit-*` headers, auto-waits when exhausted
- **Structured logging** — pino with automatic token redaction
- **AbortSignal support** — caller-controlled cancellation with per-attempt timeouts
- **Zod schemas** — runtime validation for API responses

## Install

```bash
npm install githubkit
```

## Quick Start

```typescript
import { createClient } from "githubkit";

const gh = createClient({ token: process.env.GITHUB_TOKEN });

// Get a repository
const repo = await gh.repos.get("octocat", "hello-world");
if (repo.data) {
  console.log(repo.data.full_name);
}

// List issues
const issues = await gh.issues.list("octocat", "hello-world");
if (issues.data) {
  issues.data.forEach((issue) => console.log(issue.title));
}
```

## Development

```bash
npm run build         # Build with tsup
npm run dev           # Build in watch mode
npm run typecheck     # tsc --noEmit
npm run lint          # eslint src
npm run test          # vitest run
npm run test:watch    # vitest (watch mode)
npm run test:coverage # vitest with coverage
```

## License

MIT
