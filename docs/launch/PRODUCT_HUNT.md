# Product Hunt Launch Asset Draft

- **Product Name**: MailPort
- **Tagline**: Testable, streaming email SDK for Node.js
- **Short Description**: Type-safe Node.js email engine featuring zero-network test inboxes, bounded-memory MIME streaming, strict TLS defaults, and structured delivery errors.

---

## Maker Comment Draft

Hey Product Hunt! 👋

I built MailPort to give Node.js developers a cleaner, more reliable way to send and test emails.

### The Problem

When building Node.js apps, writing fast unit tests for transactional emails is surprisingly tricky. Additionally, sending large attachments can cause unexpected V8 heap spikes when full files are buffered in memory.

### How MailPort Helps

1. **Test Every Email Without Sending One**: `@mailport/testing` provides an `InMemoryInbox` so you can verify email content, recipients, and headers directly in Vitest/Jest.
2. **Stream Attachments with Bounded Memory**: Attachments stream via `AsyncIterable<Uint8Array>` with constant peak memory usage.
3. **Structured Errors**: Know instantly if a failure is retryable without string regex matching.

MailPort is open-source (MIT) and available on npm: `npm install mailport`.

Check out the interactive playground at https://mailport-site.pages.dev and let us know what you think!
