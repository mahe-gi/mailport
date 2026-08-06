# @mailport/testing

> Network-free test utilities, in-memory transport, and inbox inspectors for MailPort.

Part of the **MailPort** open-source email SDK ecosystem for Node.js.

---

## Overview

`@mailport/testing` provides zero-network email testing via `InMemoryTransport` and `InMemoryInbox`.

---

## Installation

```bash
npm install --save-dev @mailport/testing
```

---

## Basic Usage

```typescript
import { InMemoryTransport, createTestMailer } from '@mailport/testing';

const transport = new InMemoryTransport();
const mailer = createTestMailer({ transport });

await mailer.send({
  from: 'test@example.com',
  to: 'user@example.com',
  subject: 'Test Email',
  text: 'Hello world',
});

console.log('Inbox count:', transport.inbox.count);
```

---

## Web Resources

- **Documentation Site**: [https://mailport-site.pages.dev](https://mailport-site.pages.dev)
- **GitHub Repository**: [https://github.com/mahe-gi/mailport](https://github.com/mahe-gi/mailport)
- **Issue Tracker**: [https://github.com/mahe-gi/mailport/issues](https://github.com/mahe-gi/mailport/issues)
- **License**: [MIT](https://github.com/mahe-gi/mailport/blob/main/LICENSE)
