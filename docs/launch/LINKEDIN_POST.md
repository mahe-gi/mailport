# LinkedIn Launch Post Draft

🚀 Excited to announce the Developer Preview release of **MailPort** — a modern, type-safe Node.js email SDK focused on deterministic testing and bounded-memory attachment streaming.

### Why MailPort?

Testing transactional emails in Node.js often means setting up complex HTTP mocks or running local test mail servers. Furthermore, sending large attachments can inflate Node.js heap memory.

MailPort solves both challenges cleanly:

- 🧪 **Zero-Network In-Memory Testing**: Capture and inspect sent emails in unit tests using `InMemoryTransport` and `InMemoryInbox` without network sockets.
- ⚡ **Bounded-Memory MIME Streaming**: Stream multi-megabyte attachments directly from disk or stream handles with constant memory usage (~9 MB peak heap on 100 MB attachments).
- 🔒 **Strict Security Defaults**: Mandatory TLS certificate verification, SASL over TLS, and automatic credential log redaction.
- 🏷️ **Phase-Aware Errors**: Structured error states (`not-sent`, `rejected`, `uncertain`) with `retryable` flags.

Check out the GitHub repo and interactive browser playground:

- GitHub: https://github.com/mahe-gi/mailport
- Playground: https://mailport-site.pages.dev

We'd love your feedback!

#Nodejs #TypeScript #OpenSource #SoftwareEngineering #WebDevelopment
