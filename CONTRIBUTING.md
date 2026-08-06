# Contributing to MailPort

Thank you for your interest in contributing to MailPort!

## Development Setup

1. Requires Node.js >= 22 and pnpm.
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Run verification suite:
   ```bash
   pnpm format:check
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

## Architecture Principles

- **Zero Runtime Dependencies** for core packages.
- **ESM-First**: Imports require explicit `.js` extensions.
- **Strict Types**: No `any` or non-null assertions allowed.
- **No Credential Leaks**: Never log or serialize secrets, password fields, or authorization headers.
