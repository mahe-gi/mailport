# Milestone 3 Implementation Plan: Basic SMTP Transport (`@mailport/smtp`)

## Phased Execution Strategy

### Phase 1: Package Skeleton & Build Configuration

- Create `packages/smtp/package.json` (`@mailport/smtp`).
- Configure `tsconfig.json` and `tsconfig.typecheck.json`.
- Add `@mailport/smtp` path mappings to `tsconfig.base.json`.

### Phase 2: Response Parser & Dot-Stuffer

- Implement `SmtpResponseParser` with 998-byte line limits.
- Implement `SmtpDotStuffer` for statefulUint8Array dot-stuffing.

### Phase 3: SASL Authentication Helpers

- Implement `AUTH PLAIN` and `AUTH LOGIN` payload generators.

### Phase 4: Single Connection Lifecycle Manager

- Implement `SmtpConnection` handling TCP/TLS, EHLO/HELO, STARTTLS, AUTH, MAIL FROM, RCPT TO, DATA, and QUIT.

### Phase 5: SmtpTransport & Mailer Integration

- Implement `SmtpTransport` implementing `MailTransport<SmtpProviderDetails>`.
- Export `smtp(options)` factory function.

### Phase 6: In-Process Test Infrastructure & Test Suite

- Create `FakeSmtpServer` and unit/integration tests in `packages/smtp/test/`.

### Phase 7: Verification & Dry-Run Release Audit

- Execute format, lint, typecheck, build, test, coverage, benchmark, and dry-run pack.
