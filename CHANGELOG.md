# MailPort Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.0.1] - 2026-08-06

### Initial Release

- **`@mailport/core`**:
  - Core mailer primitives (`createMailer`), type definitions, address parsing, and message option validation.
  - Typed error hierarchy (`MailError`, `MailValidationError`, `MailAuthError`, `MailConnectionError`, `MailUncertainError`, `MailCancelledError`).
  - Zero external runtime dependencies.

- **`@mailport/mime`**:
  - Zero-copy streaming MIME builder pipeline (`createMimeMessage`).
  - High-throughput Base64 line encoder and Quoted-Printable header encoder.
  - Constant ~10 MB memory usage on 100 MB attachments.

- **`@mailport/smtp`**:
  - Reliable SMTP transport (`smtp()`) implementing `MailTransport`.
  - STARTTLS and implicit TLS support with strict certificate & hostname verification enabled by default.
  - SASL PLAIN and SASL LOGIN authentication.
  - Stateful Uint8Array dot-stuffing and line parser.
  - Phase-aware delivery error classification (`not-sent`, `uncertain`, `sent`).

- **`@mailport/testing`**:
  - Zero-network `InMemoryTransport` and inspectable `InMemoryInbox`.
  - Vitest matcher integration (`inboxHasMessage`).

- **`mailport`**:
  - Unified umbrella package re-exporting core, MIME, SMTP, and testing utilities for developer onboarding.

- **`@mailport/website`**:
  - Documentation site, interactive stream playground, and API reference (`apps/website`).
