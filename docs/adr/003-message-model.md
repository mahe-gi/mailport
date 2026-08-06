# ADR 003: Transport-Neutral Message Model and Shallow Copy Immutability

## Status

Accepted

## Context

Deep-cloning user message objects breaks binary streams and custom buffer handles. However, mutating user objects causes unpredictable side effects.

## Decision

- `MailMessage` defines the user-facing contract.
- `PreparedMessage` defines the transport-facing immutable structure.
- Message preparation performs shallow structural copies of objects and arrays, preserving stream and buffer handle identity.
- User-provided streams must not be reused concurrently across multiple sends.

## Consequences

- Safe against caller mutation of array/header properties after send call.
- Zero memory penalty for large attachments or streams during validation.
