# @mailport/mime

> Bounded-memory streaming MIME generation pipeline for MailPort.

Part of the **MailPort** open-source email SDK ecosystem for Node.js.

---

## Overview

`@mailport/mime` builds RFC 5322 and RFC 2045 compliant MIME message streams chunk-by-chunk directly from AsyncIterable sources with constant ~10 MB memory usage on 100 MB attachments.

---

## Installation

```bash
npm install @mailport/core @mailport/mime
```

---

## Basic Usage

```typescript
import { createMimeMessage } from '@mailport/mime';
```

---

## Web Resources

- **Documentation Site**: [https://mailport-site.pages.dev](https://mailport-site.pages.dev)
- **GitHub Repository**: [https://github.com/mahe-gi/mailport](https://github.com/mahe-gi/mailport)
- **Issue Tracker**: [https://github.com/mahe-gi/mailport/issues](https://github.com/mahe-gi/mailport/issues)
- **License**: [MIT](https://github.com/mahe-gi/mailport/blob/main/LICENSE)
