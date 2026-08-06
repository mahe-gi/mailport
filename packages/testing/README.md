# @mailport/testing

> Network-free test utilities, in-memory transport, and Vitest matchers for MailPort.

Part of the **MailPort** open-source email SDK ecosystem for Node.js.

---

## Overview

`@mailport/testing` provides a zero-network `InMemoryTransport` and inspectable `InMemoryInbox` to test email sending logic locally in unit and integration test suites without mocking network sockets or third-party APIs.

## Planned Installation

```bash
npm install --save-dev @mailport/testing
```

## Basic Usage

```typescript
import { InMemoryTransport, createTestMailer } from '@mailport/testing';
```
