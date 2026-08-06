# Requirements Traceability Matrix — Milestone 2

| PRD ID      | Requirement Summary                      | Status   | Implemented In                                             | Test File(s)                                 |
| ----------- | ---------------------------------------- | -------- | ---------------------------------------------------------- | -------------------------------------------- |
| **CORE-01** | Promise-only send API                    | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`, `edge-cases.test.ts`       |
| **CORE-02** | Safely reusable mailer                   | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`, `edge-cases.test.ts`       |
| **CORE-03** | Defaults for sender/replyTo/headers/meta | Complete | `@project-relay/core/validation.ts`                        | `validation.test.ts`                         |
| **CORE-04** | No mutation of caller objects            | Complete | `@project-relay/core/validation.ts`                        | `validation.test.ts`, `edge-cases.test.ts`   |
| **CORE-05** | `AbortSignal` cancellation               | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`, `edge-cases.test.ts`       |
| **CORE-06** | Graceful close & closed-state            | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`, `edge-cases.test.ts`       |
| **CORE-07** | Stable transport contract                | Complete | `@project-relay/core/types.ts`                             | `mailer.test.ts`                             |
| **MSG-01**  | Named/plain addresses                    | Complete | `@project-relay/core/validation.ts`                        | `validation.test.ts`                         |
| **MSG-02**  | Unicode subjects & display names         | Complete | `@project-relay/mime/header.ts`                            | `header.test.ts`, `mime-builder.test.ts`     |
| **MSG-03**  | Text & HTML bodies                       | Complete | `@project-relay/mime/mime-builder.ts`                      | `mime-builder.test.ts`                       |
| **MSG-04**  | Attachments (buffer/path/stream)         | Complete | `@project-relay/mime/mime-builder.ts`                      | `mime-builder.test.ts`, `base64.test.ts`     |
| **MSG-05**  | Inline attachments (`contentId`)         | Complete | `@project-relay/mime/mime-builder.ts`                      | `mime-builder.test.ts`                       |
| **MSG-06**  | Custom headers & CR/LF injection guard   | Complete | `@project-relay/mime/header.ts`                            | `header.test.ts`                             |
| **MSG-07**  | Separate SMTP envelope                   | Complete | `@project-relay/core/types.ts`                             | `validation.test.ts`                         |
| **MSG-08**  | Streaming MIME generator                 | Complete | `@project-relay/mime/mime-builder.ts`                      | `mime-builder.test.ts`, `benchmark.ts`       |
| **MSG-09**  | Quoted-printable & Base64 encoders       | Complete | `@project-relay/mime/quoted-printable.ts`, `base64.ts`     | `quoted-printable.test.ts`, `base64.test.ts` |
| **MSG-10**  | Recipient/attachment/header limits       | Complete | `@project-relay/core/validation.ts`, `@project-relay/mime` | `validation.test.ts`, `benchmark.ts`         |
| **CFG-01**  | Startup validation                       | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`                             |
| **CFG-02**  | Path-specific diagnostics                | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`                             |
| **CFG-03**  | Secrets excluded from errors/logs        | Complete | `@project-relay/core/errors.ts`                            | `errors.test.ts`, `edge-cases.test.ts`       |
| **TEST-01** | Network-free in-memory transport         | Complete | `@project-relay/testing`                                   | `in-memory-transport.test.ts`                |
| **TEST-02** | Safe normalized message inbox            | Complete | `@project-relay/testing/inbox.ts`                          | `in-memory-transport.test.ts`                |
| **TEST-03** | Optional Vitest matchers                 | Complete | `@project-relay/testing/matchers.ts`                       | `in-memory-transport.test.ts`                |
| **TEST-04** | Deterministic snapshots/clock/IDs        | Complete | `@project-relay/mime/types.ts`                             | `mime-builder.test.ts`, `fixtures.test.ts`   |
| **TEST-05** | Outcome simulation                       | Complete | `@project-relay/testing`                                   | `in-memory-transport.test.ts`                |
| **OBS-01**  | Structured logger contract               | Complete | `@project-relay/core/types.ts`                             | `mailer.test.ts`, `edge-cases.test.ts`       |
| **OBS-02**  | Automatic credential redaction           | Complete | `@project-relay/core/errors.ts`                            | `errors.test.ts`, `edge-cases.test.ts`       |
| **OBS-03**  | Stable lifecycle hooks                   | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`, `edge-cases.test.ts`       |
| **OBS-04**  | Duration/transport/attempt metadata      | Complete | `@project-relay/core/mailer.ts`                            | `mailer.test.ts`                             |
| **MIG-05**  | SemVer & breaking-change model           | Partial  | `package.json`                                             | N/A                                          |
