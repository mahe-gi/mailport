# @mailport/smtp

> Reliable streaming SMTP transport for MailPort.

Part of the **MailPort** open-source email SDK ecosystem for Node.js.

---

## Overview

`@mailport/smtp` provides an SMTP transport for `@mailport/core` supporting STARTTLS, implicit TLS, SASL PLAIN/LOGIN authentication, stateful dot-stuffing, and 3-tier delivery error classification.

---

## Installation

```bash
npm install @mailport/core @mailport/smtp
```

---

## Basic Usage

```typescript
import { createMailer } from '@mailport/core';
import { smtp } from '@mailport/smtp';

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
```

---

## Web Resources

- **Documentation Site**: [https://mailport-site.pages.dev](https://mailport-site.pages.dev)
- **GitHub Repository**: [https://github.com/mahe-gi/mailport](https://github.com/mahe-gi/mailport)
- **Issue Tracker**: [https://github.com/mahe-gi/mailport/issues](https://github.com/mahe-gi/mailport/issues)
- **License**: [MIT](https://github.com/mahe-gi/mailport/blob/main/LICENSE)
