# Requirements Traceability Matrix

This matrix maps technical requirements to implementation components and verification tests.

## Package Architecture Traceability

| Req ID      | Requirement Description             | Implementation Status | Primary Implementation File | Verification Test                         |
| ----------- | ----------------------------------- | --------------------- | --------------------------- | ----------------------------------------- |
| **ARCH-01** | Modular zero-dependency core        | Complete              | `@mailport/core`            | `mailer.test.ts`, `validation.test.ts`    |
| **ARCH-02** | Streaming MIME builder pipeline     | Complete              | `@mailport/mime`            | `mime-builder.test.ts`, `benchmark.ts`    |
| **ARCH-03** | In-memory testing transport & inbox | Complete              | `@mailport/testing`         | `in-memory-transport.test.ts`             |
| **ARCH-04** | Basic SMTP transport engine         | Complete              | `@mailport/smtp`            | `transport.test.ts`, `connection.test.ts` |

## Feature Traceability Matrix

| Req ID      | Requirement Description              | Status   | Primary Component                          | Verification Test                            |
| ----------- | ------------------------------------ | -------- | ------------------------------------------ | -------------------------------------------- |
| **MSG-01**  | Type-safe message preparation        | Complete | `@mailport/core/validation.ts`             | `validation.test.ts`                         |
| **MSG-02**  | Envelope normalization & fallback    | Complete | `@mailport/core/validation.ts`             | `validation.test.ts`, `edge-cases.test.ts`   |
| **MIME-01** | Boundary generation & RFC compliance | Complete | `@mailport/mime/mime-builder.ts`           | `mime-builder.test.ts`                       |
| **MIME-02** | Base64 stream encoding               | Complete | `@mailport/mime/base64.ts`                 | `base64.test.ts`                             |
| **MIME-03** | Quoted-Printable header encoding     | Complete | `@mailport/mime/quoted-printable.ts`       | `quoted-printable.test.ts`, `header.test.ts` |
| **SMTP-01** | EHLO / HELO handshake & capabilities | Complete | `@mailport/smtp/connection.ts`             | `connection.test.ts`                         |
| **SMTP-02** | Implicit TLS & STARTTLS upgrade      | Complete | `@mailport/smtp/connection.ts`             | `connection.test.ts`                         |
| **SMTP-03** | SASL PLAIN & LOGIN authentication    | Complete | `@mailport/smtp/auth.ts`                   | `connection.test.ts`                         |
| **SMTP-04** | Per-recipient outcome tracking       | Complete | `@mailport/smtp/transport.ts`              | `transport.test.ts`                          |
| **TEST-01** | Network-free test transport          | Complete | `@mailport/testing/in-memory-transport.ts` | `in-memory-transport.test.ts`                |
| **TEST-02** | Safe normalized message inbox        | Complete | `@mailport/testing/inbox.ts`               | `in-memory-transport.test.ts`                |
| **TEST-03** | Optional Vitest matchers             | Complete | `@mailport/testing/matchers.ts`            | `in-memory-transport.test.ts`                |
| **TEST-04** | Deterministic snapshots/clock/IDs    | Complete | `@mailport/mime/types.ts`                  | `mime-builder.test.ts`, `fixtures.test.ts`   |
| **TEST-05** | Outcome simulation                   | Complete | `@mailport/testing`                        | `in-memory-transport.test.ts`                |
| **OBS-01**  | Structured logger contract           | Complete | `@mailport/core/types.ts`                  | `mailer.test.ts`, `edge-cases.test.ts`       |
| **OBS-02**  | Automatic credential redaction       | Complete | `@mailport/core/errors.ts`                 | `errors.test.ts`, `edge-cases.test.ts`       |
| **OBS-03**  | Stable lifecycle hooks               | Complete | `@mailport/core/mailer.ts`                 | `mailer.test.ts`, `edge-cases.test.ts`       |
| **OBS-04**  | Duration/transport/attempt metadata  | Complete | `@mailport/core/mailer.ts`                 | `mailer.test.ts`                             |
