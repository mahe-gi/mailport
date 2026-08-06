# @project-relay/core

> Core engine, types, validation, and error primitives for Project Relay email SDK.

Part of the **Project Relay** open-source email SDK ecosystem for Node.js.

## Overview

`@project-relay/core` provides the foundational type definitions, runtime message validation, error hierarchy, and safe mailer engine for Project Relay. It has **zero external runtime dependencies**.

## Features

- **Typed Error Hierarchy**: `MailError` base class with 13 domain-specific error subclasses (`MailAuthError`, `MailRateLimitError`, `MailValidationError`, etc.), complete credential redaction, and `toJSON()` serialization.
- **Message Validation**: Normalizes recipient addresses, enforces safe structural limits, and guards against CR/LF header injection.
- **Mailer Engine**: Supports promise-based send, `AbortSignal` cancellation, lifecycle hooks (`onBeforeSend`, `onAfterSend`, `onError`), and graceful drain-and-close.
- **Deterministic Abstractions**: Injectable `Clock` and `IdSource` for deterministic testing.

## Usage

```typescript
import { Mailer, prepareMessage } from '@project-relay/core';

const prepared = prepareMessage(
  {
    to: 'user@example.com',
    subject: 'Welcome',
    text: 'Hello world',
  },
  { from: 'sender@example.com' },
);
```

## Requirements

- Node.js >= 22.0.0

## License

MIT
