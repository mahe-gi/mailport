# MailPort Launch Readiness & Technical Audit

**Date**: August 11, 2026
**Repository**: [mahe-gi/mailport](https://github.com/mahe-gi/mailport)
**Website**: [https://mailport-site.pages.dev/](https://mailport-site.pages.dev/)
**npm**: [https://www.npmjs.com/package/mailport](https://www.npmjs.com/package/mailport)

---

## Executive Summary

MailPort is a TypeScript-first Node.js email SDK designed around three core principles:

1. **Deterministic Email Testing**: Zero-network `InMemoryTransport` and inspectable `InMemoryInbox` to test emails without sending real messages or mocking HTTP clients.
2. **Bounded-Memory MIME Streaming**: `AsyncIterable<Uint8Array>` pipeline for streaming multi-megabyte email attachments chunk-by-chunk without loading full files into memory buffers.
3. **Strict SMTP Security Defaults & Phase-Aware Errors**: Mandatory TLS certificate and hostname verification, SASL PLAIN enforcement over TLS, and granular error classification (`not-sent`, `rejected`, `uncertain`) with automatic secret redaction.

This comprehensive launch-readiness audit evaluates the entire repository across architecture, public claims, documentation, SEO, performance benchmarks, package discovery, and security.

---

## Baseline Command Results

### Environment Details

- **Node.js Version**: `v24.18.0`
- **Package Manager**: `pnpm v11.15.1`
- **Operating System**: macOS (Darwin 25.5.0 ARM64)

### Verification Suite Baseline

| Command               | Result   | Duration | Details                                                                  |
| --------------------- | -------- | -------- | ------------------------------------------------------------------------ |
| `pnpm build`          | **PASS** | ~2.1s    | `tsc --build --clean && tsc --build` completed with 0 errors             |
| `pnpm typecheck`      | **PASS** | ~3.1s    | 7 of 7 workspace projects passed type checking                           |
| `pnpm lint`           | **PASS** | ~3.8s    | ESLint passed with 0 warnings/errors                                     |
| `pnpm test`           | **PASS** | ~0.8s    | 15 test files, 104 tests passed (requires loopback socket permission)    |
| `pnpm test:coverage`  | **PASS** | ~1.0s    | Statement: **86.31%**, Branch: **80.89%**, Function: **91.3%**           |
| `pnpm format:check`   | **PASS** | ~1.8s    | Prettier check passed across all files                                   |
| `pnpm benchmark:mime` | **PASS** | ~0.35s   | 136.84 MB emitted, **387.57 MB/s**, **8.98 MB** peak heap delta          |
| `pnpm benchmark:smtp` | **PASS** | ~1.59s   | 136.84 MB transmitted, **85.89 MB/s**, **8.69 MB** post-GC retained heap |

---

## 1. Repository Architecture & Package Relationships

### Package Relationship Graph

```
                     +---------------------------------------+
                     |                mailport               |
                     |       (Unified Umbrella Package)      |
                     +-------------------+-------------------+
                                         |
         +-------------------------------+-------------------------------+
         |                               |                               |
         v                               v                               v
+------------------+           +------------------+            +------------------+
|  @mailport/mime  |           |  @mailport/smtp  |            | @mailport/testing|
+--------+---------+           +--------+---------+            +--------+---------+
         |                              |                               |
         +-------------------+----------+                               |
                             |                                          |
                             v                                          v
                   +-------------------+                      +-------------------+
                   |   @mailport/core  |                      |   @mailport/core  |
                   | (Zero-dep Engine) |                      | (Zero-dep Engine) |
                   +-------------------+                      +-------------------+
```

### End-to-End Send Request Flow

```
Application Call
  │
  ▼
createMailer(options)
  │
  ▼
mailer.send(message, { signal })
  │
  ├─► 1. Prepare & Validate: prepareMessage() -> Address parsing, CRLF injection checks, capability checks
  ├─► 2. Lifecycle Hook: onBeforeSend()
  ├─► 3. Transport Delegation: transport.send(preparedMsg, context)
  │      │
  │      ├─► [SMTP Transport Flow]
  │      │     ├─► Socket Connect (TCP or Implicit TLS)
  │      │     ├─► Read 220 Banner & EHLO Handshake
  │      │     ├─► Upgrade TLS via STARTTLS (Strict CA validation)
  │      │     ├─► Re-EHLO & SASL PLAIN / LOGIN Auth (TLS mandatory)
  │      │     ├─► MAIL FROM & RCPT TO envelope negotiation
  │      │     ├─► DATA command -> 354 response
  │      │     ├─► Stream createMimeMessage(preparedMsg) via SmtpDotStuffer to socket
  │      │     ├─► Send terminator \r\n.\r\n & await 250 response
  │      │     └─► QUIT connection (single connection per send)
  │      │
  │      └─► [InMemory Transport Flow]
  │            ├─► Validate inputs & check simulated outcomes
  │            └─► Capture PreparedMessage into InMemoryInbox without network
  │
  ├─► 4. Derive MailResult & status ('accepted' | 'partially-accepted' | 'deferred')
  ├─► 5. Lifecycle Hook: onAfterSend()
  ▼
Return MailResult to Caller
```

---

## 2. Public API Summary

| Package             | Exported Symbols                                                                                                                                | Purpose                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `mailport`          | `createMailer`, `smtp`, `SmtpTransport`, `createMimeMessage`, `InMemoryTransport`, `InMemoryInbox`, `createTestMailer`, All Core Errors & Types | Unified onboarding entry point                                                    |
| `@mailport/core`    | `createMailer`, `Mailer`, `prepareMessage`, `parseAddress`, `normalizeAddresses`, `MailError` (and 13 subclass errors), `redactRecord`          | Core mailer engine, address validation, error hierarchy, zero-dependency contract |
| `@mailport/mime`    | `createMimeMessage`, `Base64StreamEncoder`, `QuotedPrintableEncoder`, `encodeHeaderValue`, `foldHeader`, `formatAddress`, `formatParameter`     | Streaming RFC 5322 / RFC 2045 MIME generator and byte encoders                    |
| `@mailport/smtp`    | `smtp`, `SmtpTransport`, `SmtpConnection`, `SmtpDotStuffer`, `SmtpResponseParser`                                                               | Production-grade single-connection SMTP transport with STARTTLS and SASL          |
| `@mailport/testing` | `InMemoryTransport`, `InMemoryInbox`, `createTestMailer`, `inboxHasMessage`                                                                     | Network-free test transport, inspectable inbox, and Vitest matchers               |

---

## 3. Comprehensive Audit Findings

### A. Version Consistency & Validation Gaps

- **Issue**: Package manifests in `packages/*` use `0.0.2`, while `apps/website/package.json`, `README.md`, `apps/website/index.html`, and `CHANGELOG.md` reference `0.0.1`.
- **Root Cause**: Manual version edits without automated verification across docs and manifests.
- **Remediation**: Establish a single source of truth (`package.json`) and build an automated version validation script (`scripts/validate-versions.js`) run in CI. Update all READMEs, website badges, and CHANGELOG.md for `0.0.2`.

### B. Unproven & Overstated Claims

- **Issue**: The site/README claimed "zero-copy MIME stream generation" and "0 KB buffer overhead".
- **Technical Reality**: Base64 encoding, header folding, line wrapping, string conversion, and dot-stuffing require Uint8Array chunk allocations. Memory is _bounded_, not _zero-copy_.
- **Remediation**: Rewrite all public claims to: "bounded-memory MIME streaming", "streams attachments without buffering complete files", and "processes attachment data incrementally using AsyncIterable<Uint8Array>".

### C. Single-Connection SMTP Model Explanation

- **Issue**: Website promoted single-connection transport without explaining trade-offs.
- **Technical Reality**: MailPort opens a new connection per message send, executes EHLO/STARTTLS/AUTH, sends the message, and sends QUIT.
- **Advantages**: Eliminates stale pool connection errors, avoids socket state leaks between requests, deterministic lifecycle per send attempt.
- **Trade-offs**: Slightly higher latency per message compared to pooled connections.
- **Remediation**: Document connection lifecycle explicitly in `/docs/smtp` and compare with pooled transports.

### D. Preview Maturity Labeling

- **Issue**: The site did not clearly label the project's current status.
- **Remediation**: Clearly add "Developer Preview · v0.0.2" badges to hero, headers, and documentation. State explicitly that public APIs may evolve before 1.0.

### E. SEO & Website Architecture Gaps

- **Issue**: Site uses hash anchors (`/#overview`, `/#docs`). Pages cannot be indexed separately by search engines. Direct navigation to `/docs/smtp` or refreshing subroutes on Cloudflare Pages breaks without static routes.
- **Remediation**: Implement static HTML route generation or lightweight multi-page routing preserving progressive enhancement and black-and-white visual identity. Add unique meta tags, Open Graph, Twitter cards, JSON-LD structured data, sitemap.xml, robots.txt, and a 1200x630 social preview image.

### F. Nodemailer Comparison & Positioning

- **Issue**: Developers need a clear, objective comparison without anti-patterns.
- **Remediation**: Create a dedicated `/compare/nodemailer` route acknowledging Nodemailer's maturity while highlighting MailPort's strengths in deterministic email testing, typed error states, and bounded streaming.

### G. Runnable Framework Examples

- **Issue**: Only a basic Node example existed (`examples/node`).
- **Remediation**: Add typechecked, runnable examples for `examples/express`, `examples/nextjs`, `examples/fastify`, `examples/vitest`, and `examples/large-attachment`.

---

## 4. Prioritized Implementation Plan

```
Phase 1: Correctness & Credibility (Version sync script, claim updates, connection docs, preview badges)
  │
  ▼
Phase 2: Product Positioning & Conversion (Hero rewrite, simulator disclaimer, copyable code)
  │
  ▼
Phase 3: Technical SEO & Social Sharing (Crawlable routes, meta tags, social preview, JSON-LD, sitemap)
  │
  ▼
Phase 4: Documentation Architecture (Getting Started, SMTP, Testing, Attachments, Errors, Security, Troubleshooting)
  │
  ▼
Phase 5: Honest Nodemailer Comparison (/compare/nodemailer feature matrix & guidance)
  │
  ▼
Phase 6: Package Discovery & npm Presentation (Package.json keywords, files maps, pnpm pack verification)
  │
  ▼
Phase 7: Runnable Integration Examples (Express, Next.js, Fastify, Vitest, Large Attachment)
  │
  ▼
Phase 8: Shareable MIME Playground & Doctor RFC (URL state, RFC for MailPort Doctor CLI)
  │
  ▼
Phase 9: Performance & Benchmark Credibility (BENCHMARK_METHODOLOGY.md & BENCHMARK_RESULTS.md)
  │
  ▼
Phase 10: Testing, Security & Resilience (Header injection, CRLF, chunk boundaries, SECURITY.md)
  │
  ▼
Phase 11: Website Performance & Cloudflare Readiness (_headers, _redirects, Lighthouse optimization)
  │
  ▼
Phase 12: Analytics Plan (Privacy-preserving analytics adapter & documentation)
  │
  ▼
Phase 13: Launch Content Assets (Show HN, Dev.to article, LinkedIn, Product Hunt drafts in docs/launch/)
```
