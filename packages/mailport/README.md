# mailport

> Unified, type-safe, streaming email SDK for Node.js.

The `mailport` umbrella package provides a single convenient entry point for `@mailport/core`, `@mailport/mime`, `@mailport/smtp`, and `@mailport/testing`.

---

## Installation

```bash
npm install mailport
```

---

## Quick Start

```typescript
import { createMailer, smtp } from 'mailport';

const mailer = createMailer({
  transport: smtp({
    host: 'smtp.example.com',
    port: 587,
    tls: 'starttls',
    auth: {
      user: process.env.SMTP_USER!,
      pass: process.env.SMTP_PASSWORD!,
    },
  }),
});

await mailer.send({
  from: 'hello@example.com',
  to: 'user@example.com',
  subject: 'Hello from MailPort',
  text: 'MailPort is working.',
});
```

---

## Testing Example

```typescript
import { createTestMailer, InMemoryTransport } from 'mailport';

const transport = new InMemoryTransport();
const mailer = createTestMailer({ transport });

await mailer.send({
  from: 'sender@example.com',
  to: 'recipient@example.com',
  subject: 'Test Email',
  text: 'Zero-network local unit testing.',
});

console.log('Inbox count:', transport.inbox.count);
```
