# Show HN: MailPort – a streaming and testable email SDK for Node.js

**Title**: Show HN: MailPort – a streaming and testable email SDK for Node.js

**Link**: [https://github.com/mahe-gi/mailport](https://github.com/mahe-gi/mailport)

---

## Post Content

Hi HN,

I built MailPort because I was frustrated by two common issues when sending transactional emails in Node.js applications:

1. **Flaky / slow unit tests**: Testing email sending logic usually required spinning up local mock servers or stubbing network requests.
2. **Memory spikes on large attachments**: Loading 50 MB+ attachments into memory buffers before sending inflated V8 heap usage and triggered unexpected GC pauses.

MailPort is an open-source, type-safe Node.js email SDK designed to solve these specific problems:

### Key Features

- **Deterministic In-Memory Testing**: Includes `@mailport/testing` with `InMemoryTransport` and `InMemoryInbox` so you can assert sent emails, recipients, and content in Vitest/Jest without network calls or third-party mocks.
- **Bounded-Memory MIME Streaming**: Generates RFC 5322 MIME messages using `AsyncIterable<Uint8Array>` streams. Attachments stream directly from disk or stream handles with constant memory usage.
- **Strict Security Defaults**: Mandatory TLS certificate & hostname verification, SASL PLAIN/LOGIN over TLS, and automatic secret redaction in error logs.
- **Phase-Aware Errors**: Error classes explicitly specify `retryable` flags and delivery state (`not-sent`, `rejected`, `uncertain`) to avoid duplicate sends on disconnect.

### Technical Architecture

- `createMimeMessage` returns an `AsyncIterable<Uint8Array>` chunk stream.
- Base64 encoding processes binary chunks in multiples of 3 bytes, preserving remainders across chunk boundaries without buffering full files.
- Single-connection SMTP model: opens a dedicated connection per message send, avoiding stale pool connection bugs.

### Current Status

MailPort is currently in **Developer Preview (v0.0.2)**. It requires Node.js 22+.

**When to choose Nodemailer instead**: Nodemailer is the mature, battle-tested default for Node.js. If you need connection pooling, OAuth2, or diverse transport plugins (SES, Sendmail), stick with Nodemailer!

**When to consider MailPort**: If deterministic email testing and bounded-memory attachment streaming are your primary requirements.

Repo: https://github.com/mahe-gi/mailport
Docs: https://mailport-site.pages.dev

I’d love to hear your feedback on the streaming MIME architecture and error model!
