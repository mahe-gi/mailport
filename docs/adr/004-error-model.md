# ADR 004: Explicit Error Hierarchy, Redaction, and Delivery States

## Status

Accepted

## Context

Developers need to know whether a failure is retryable without parsing string messages. Errors must also never leak credentials or personal content into logs/JSON.

## Decision

- All errors inherit from `MailError` and specify: `code`, `category`, `retryable`, `deliveryState` (`not-sent` | `rejected` | `uncertain`).
- `toJSON()` and custom inspect methods automatically redact sensitive keys (`password`, `token`, `secret`, `auth`, `key`, `bearer`, `credentials`).
- Delivery uncertainty (`MailUncertainError`) marks `retryable: false` by default to prevent duplicate emails.

## Consequences

- Clear, programmatic error handling for callers.
- Guaranteed zero credential leak in logs.
