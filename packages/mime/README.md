# @project-relay/mime

> Standards-compliant streaming MIME generation pipeline for Project Relay.

Part of the **Project Relay** open-source email SDK ecosystem for Node.js.

## Features

- **Streaming Output**: Produces `AsyncIterable<Uint8Array>` with zero complete attachment buffering.
- **Strict RFC Compliance**: CRLF line endings, RFC 2047 encoded words, RFC 5322 header folding (78 char target, 998 max limit), RFC 2045 Quoted-Printable and Base64 line formatting (76 chars).
- **Security & Safety**: Automatic **BCC header omission**, CR/LF header injection protection, and safe stream resource cleanup.
- **Multipart Nesting Engine**: Generates `multipart/alternative`, `multipart/related`, and `multipart/mixed` structures cleanly.
- **Zero Third-Party Runtime Dependencies**: Pure TypeScript implementation using Node.js standard APIs.
- **Deterministic Test Mode**: Injectable clock, message IDs, and boundary sources for reproducible snapshots.

## Usage

```typescript
import { prepareMessage } from '@project-relay/core';
import { createMimeMessage } from '@project-relay/mime';

const prepared = prepareMessage(
  {
    to: 'user@example.com',
    subject: 'Hello World',
    text: 'Plain text content',
    html: '<h1>HTML Content</h1>',
  },
  { from: 'sender@example.com' },
);

const mimeStream = createMimeMessage(prepared);

for await (const chunk of mimeStream) {
  // Process Uint8Array chunk
}
```

## Requirements

- Node.js >= 22.0.0

## License

MIT
