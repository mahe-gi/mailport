# ADR 007: MIME Header and Body Encoding Strategy

## Status

Accepted

## Context

RFC 5322 and RFC 2045 require strict CRLF line endings, line length limits (78 chars target, 998 max limit for headers; 76 chars for QP and Base64 bodies), and specific parameter/header encoding standards for Unicode content.

## Decision

- Header values containing non-ASCII characters use RFC 2047 Base64 encoded-words (`=?UTF-8?B?...?=`).
- Long headers are folded using CRLF and single space indentation.
- Unicode attachment filenames use RFC 5987 / RFC 2231 parameter encoding (`filename*="utf-8''..."`).
- Text bodies use Quoted-Printable encoding formatted into CRLF lines <= 76 characters.
- Binary attachments use Base64 encoding formatted into CRLF lines <= 76 characters.

## Consequences

- Guaranteed RFC compliance across all email clients and mail transport agents.
- Zero corruption of multibyte UTF-8 characters across chunk boundaries.
