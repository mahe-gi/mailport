# @project-relay/testing

> Network-free test utilities, in-memory transport, and Vitest matchers for Project Relay.

Part of the **Project Relay** open-source email SDK ecosystem for Node.js.

## Overview

`@project-relay/testing` provides a zero-network `InMemoryTransport` and inspectable `InMemoryInbox` to test email sending logic locally in unit and integration test suites without mocking network sockets or third-party APIs.

## Features

- **Network-Free Transport**: `InMemoryTransport` captures all sent messages in an immutable inbox.
- **Outcome Simulation**: Simulate successes, temporary failures, rate-limits, authentication errors, and partial rejections on demand.
- **Vitest Matcher Subpath**: Importable matcher helper (`@project-relay/testing/matchers`) for Vitest assertions.

## Usage

```typescript
import { InMemoryTransport, createTestMailer } from '@project-relay/testing';

const transport = new InMemoryTransport();
const mailer = createTestMailer(transport);

await mailer.send({
  to: 'test@example.com',
  subject: 'Test Email',
  text: 'Hello from test',
});

console.log(transport.inbox.count); // 1
console.log(transport.inbox.latest()?.subject); // "Test Email"
```

## Requirements

- Node.js >= 22.0.0

## License

MIT
