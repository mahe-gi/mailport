# MailPort Express.js Example

This example demonstrates integrating MailPort into an Express.js web server.

## Features

- Reads SMTP credentials securely from environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`).
- Maps `MailError` instances to structured HTTP error responses.

## Running the Example

```bash
pnpm --filter @mailport/example-express start
```
