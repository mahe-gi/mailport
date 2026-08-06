# Project Relay

> Modern, TypeScript-first email SDK for Node.js.

Project Relay provides one small, consistent, transport-neutral API across SMTP and email API providers while making configuration, typed errors, testing, observability, and migrations substantially easier for developers.

**Current Status**: Developer Preview (Milestone 2 — Streaming MIME Pipeline Complete)

## Packages

- [`@project-relay/core`](./packages/core) — Core types, validation, errors, mailer engine.
- [`@project-relay/testing`](./packages/testing) — Network-free `InMemoryTransport` and test helpers.
- [`@project-relay/mime`](./packages/mime) — Standards-compliant streaming MIME generator (`AsyncIterable<Uint8Array>`).

## Quick Start

```typescript
import { prepareMessage } from '@project-relay/core';
import { createMimeMessage } from '@project-relay/mime';

const message = prepareMessage(
  {
    to: 'user@example.com',
    subject: 'Welcome to Project Relay',
    text: 'Hello world!',
    html: '<h1>Hello world!</h1>',
  },
  { from: 'Acme Support <support@acme.com>' },
);

const mimeStream = createMimeMessage(message);

for await (const chunk of mimeStream) {
  // Process Uint8Array chunk
}
```

## Requirements

- Node.js >= 22.0.0
- pnpm >= 9.0.0

## License

MIT
