# MailPort

> Developer-friendly, high-performance email SDK for Node.js.

MailPort is a modern, zero-dependency Node.js email SDK providing type-safe message construction, high-throughput streaming MIME building, and reliable SMTP transport.

---

## Planned Packages

The MailPort ecosystem consists of four modular packages:

- **[`@mailport/core`](./packages/core)**: Core primitives, types, validation, error model, and mailer interface (Zero external dependencies).
- **[`@mailport/mime`](./packages/mime)**: High-performance streaming MIME engine with Base64 and Quoted-Printable encoders.
- **[`@mailport/smtp`](./packages/smtp)**: Reliable SMTP transport with STARTTLS, implicit TLS, and SASL authentication.
- **[`@mailport/testing`](./packages/testing)**: In-memory transport and local testing utilities.

---

## Installation Example (Planned npm packages)

```bash
npm install @mailport/core @mailport/smtp
```

---

## Quick Start Example

```typescript
import { createMailer } from '@mailport/core';
import { smtp } from '@mailport/smtp';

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
  from: 'sender@example.com',
  to: 'recipient@example.com',
  subject: 'Hello from MailPort',
  text: 'MailPort is working.',
});
```

---

## System Requirements

- **Node.js**: Minimum `22.0.0` (Recommended `24 LTS`)
- **Module Format**: ESM-only (`"type": "module"`)
