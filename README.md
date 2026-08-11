# MailPort

> Developer-friendly, type-safe, streaming email SDK for Node.js.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![npm version](https://img.shields.io/npm/v/mailport.svg)](https://www.npmjs.com/package/mailport)
[![Node.js CI](https://github.com/mahe-gi/mailport/actions/workflows/ci.yml/badge.svg)](https://github.com/mahe-gi/mailport/actions)

MailPort is a modern email sending SDK built for Node.js 22+. It features bounded-memory MIME stream generation, reliable single-connection SMTP transport with strict security defaults, and zero-network in-memory test utilities.

---

## Quick Start

### 1. Installation

Install the unified umbrella package:

```bash
npm install mailport
```

Or install individual modular packages:

```bash
npm install @mailport/core @mailport/smtp
npm install --save-dev @mailport/testing
```

### 2. Basic Example

```typescript
import { createMailer, smtp } from 'mailport';

const mailer = createMailer({
  transport: smtp({
    host: process.env.SMTP_HOST!,
    port: 587,
    tls: 'starttls',
    auth: {
      user: process.env.SMTP_USER!,
      pass: process.env.SMTP_PASSWORD!,
    },
  }),
});

const result = await mailer.send({
  from: 'sender@example.com',
  to: 'recipient@example.com',
  subject: 'Hello from MailPort',
  text: 'MailPort is working cleanly.',
});

console.log('Result ID:', result.id);
console.log('Accepted recipients:', result.accepted);
```

---

## Workspace Packages

| Package                                                                | Version | Description                                                      |
| ---------------------------------------------------------------------- | ------- | ---------------------------------------------------------------- |
| [`mailport`](https://www.npmjs.com/package/mailport)                   | `0.0.3` | Unified SDK re-exporting core, MIME, SMTP, and testing utilities |
| [`@mailport/core`](https://www.npmjs.com/package/@mailport/core)       | `0.0.3` | Core mailer engine, types, address validation, error hierarchy   |
| [`@mailport/mime`](https://www.npmjs.com/package/@mailport/mime)       | `0.0.3` | Bounded-memory streaming MIME builder and encoders               |
| [`@mailport/smtp`](https://www.npmjs.com/package/@mailport/smtp)       | `0.0.3` | Reliable SMTP transport supporting STARTTLS & SASL               |
| [`@mailport/testing`](https://www.npmjs.com/package/@mailport/testing) | `0.0.3` | Zero-network `InMemoryTransport` and `InMemoryInbox`             |

---

## Documentation & Web Resources

- **Documentation Site**: [https://mailport-site.pages.dev](https://mailport-site.pages.dev)
- **GitHub Repository**: [https://github.com/mahe-gi/mailport](https://github.com/mahe-gi/mailport)
- **Issue Tracker**: [https://github.com/mahe-gi/mailport/issues](https://github.com/mahe-gi/mailport/issues)

---

## Testing Example

```typescript
import { describe, expect, it } from 'vitest';
import { InMemoryTransport, createTestMailer } from '@mailport/testing';

describe('Transactional Mailer', () => {
  it('captures email in memory without network calls', async () => {
    const transport = new InMemoryTransport();
    const mailer = createTestMailer({ transport });

    await mailer.send({
      from: 'app@example.com',
      to: 'user@example.com',
      subject: 'Welcome',
      text: 'Thanks for registering.',
    });

    expect(transport.inbox.count).toBe(1);
    expect(transport.inbox.latest()?.to[0].address).toBe('user@example.com');
  });
});
```

---

## License

Released under the [MIT License](LICENSE).
