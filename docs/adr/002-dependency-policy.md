# ADR 002: Zero Runtime Dependency Policy for Core

## Status

Accepted

## Context

Dependency bloat, supply-chain vulnerabilities, and version conflicts cause maintenance overhead. Node.js built-ins (`node:crypto`, `node:net`, `node:tls`, `node:stream`, `performance`) provide high-performance standard APIs.

## Decision

`@project-relay/core` must maintain zero third-party runtime dependencies. Any exception requires a formal ADR evaluating cost, security, and maintenance posture.

## Consequences

- Validation, error handling, address parsing, and message preparation are written using pure TypeScript/JavaScript.
- Reduced attack surface and light install size.
