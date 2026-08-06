# MailPort — Development Progress

## Repository Overview & Architecture

- **Project Name**: MailPort (Official npm scope: `@mailport/*`).
- **Runtime Target**: Node.js 22+ (ESM-only, `"type": "module"`).
- **Core Architecture**: Modular monorepo (`packages/core`, `packages/mime`, `packages/testing`, `packages/smtp`).

---

## Milestone Status

### Milestone 1: Core Architecture & Message Abstractions

- Status: **COMPLETED & COMMITTED** (`137d179`)
- Core contracts, message model, error hierarchy, validation, address parsing, and `@mailport/testing` package.

### Milestone 2: Streaming MIME Engine

- Status: **COMPLETED & COMMITTED** (`137d179`)
- High-performance zero-dependency streaming MIME builder, Base64/Quoted-Printable encoders, boundary generators, header formatters.
- Benchmark: 437 MB/s streaming throughput, 16.37 MB peak heap delta for 100 MB payload.

### Milestone 3: Basic SMTP Transport (`@mailport/smtp`)

- Status: **IMPLEMENTATION COMPLETE & VERIFIED** (Awaiting Commit Approval)
- Features implemented:
  1. Single SMTP connection lifecycle per `send()`.
  2. Strict TLS certificate and hostname verification enabled by default (no `rejectUnauthorized: false` in codebase).
  3. Committed RSA test certificate with SAN entries (`DNS:localhost`, `IP:127.0.0.1`) and `extendedKeyUsage=serverAuth`.
  4. SASL `AUTH PLAIN` and `AUTH LOGIN` authentication over TLS with credential redaction in internal state.
  5. Envelope handling (`MAIL FROM`, `RCPT TO` per-recipient status tracking: `accepted`, `rejected`, `deferred`).
  6. Phase-aware delivery state error mapping (`not-sent` during pre-terminator streaming, `uncertain` during terminator/reply, `sent` post-250 reply).
  7. Streaming MIME body transmission with stateful Uint8Array dot-stuffing.
  8. Memory sampling benchmark reporting peak heap, external, array buffers, RSS, pre-GC, and post-GC metrics.
  9. Isolated npm consumer verification cleanly passing ESM compilation, typechecking, and live verified-TLS send.

---

## Verification Matrix

| Suite                 | Result | Details                                                          |
| --------------------- | ------ | ---------------------------------------------------------------- |
| `pnpm format:check`   | PASSED | Prettier code style verified                                     |
| `pnpm lint`           | PASSED | 0 errors, 0 warnings                                             |
| `pnpm typecheck`      | PASSED | Clean typecheck from scratch across all workspace packages       |
| `pnpm build`          | PASSED | Clean ESM output in `dist/`                                      |
| `pnpm test`           | PASSED | 14 test files passed, 101 / 101 tests passed (100%)              |
| `pnpm test:coverage`  | PASSED | 85.41% statements, 80.75% branches                               |
| `pnpm benchmark:mime` | PASSED | 437 MB/s, 16.37 MB peak heap delta                               |
| `pnpm benchmark:smtp` | PASSED | 79.80 MB/s, 124.73 MB peak heap, 8.71 MB post-GC retained        |
| `pnpm pack --dry-run` | PASSED | Clean tarballs for `@mailport/{core,testing,mime,smtp}`          |
| Tarball Cleanliness   | PASSED | Zero test/fixture/benchmark file leakage in `packages/smtp/dist` |
| Isolated Consumer     | PASSED | Fresh `.tgz` installed via npm; ESM, TS, and TLS send verified   |
