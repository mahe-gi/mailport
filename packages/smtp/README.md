# @mailport/smtp

> Reliable streaming SMTP transport for MailPort.

Part of the **MailPort** open-source email SDK ecosystem for Node.js.

---

## Overview

`@mailport/smtp` provides a simple, high-performance, streaming SMTP transport for `@mailport/core`.

## Planned Installation

```bash
npm install @mailport/core @mailport/smtp
```

## Basic Usage

```typescript
import { createMailer } from '@mailport/core';
import { smtp } from '@mailport/smtp';

const mailer = createMailer({
  transport: smtp({
    host: 'smtp.example.com',
    port: 587,
    tls: 'starttls',
    auth: {
      user: 'username',
      pass: 'password',
    },
  }),
});
```
