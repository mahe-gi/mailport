# ADR 006: Streaming MIME Generation Architecture

## Status

Accepted

## Context

Standard email attachment generation often loads complete files or buffers into memory before transmission, causing heap inflation and memory exhaustion when handling multi-megabyte attachments.

## Decision

- `createMimeMessage` returns an `AsyncIterable<Uint8Array>`.
- Body encodings (Quoted-Printable) and attachment encodings (Base64) process content incrementally in streaming chunks.
- Leftover byte remainders (1 or 2 bytes for Base64, line fragments for Quoted-Printable) are preserved across chunk boundaries without buffering full attachments.
- SMTP dot-stuffing is excluded from the MIME layer and reserved for the SMTP transport.
- BCC headers are omitted from MIME header output per RFC 5322 security requirements.

## Consequences

- 100 MB+ attachments stream cleanly with under 20 MB additional heap.
- Memory consumption remains independent of attachment size.
