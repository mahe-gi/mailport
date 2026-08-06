# Milestone 3 PRD: Basic SMTP Transport (`@mailport/smtp`)

## Overview

Milestone 3 adds `@mailport/smtp`, providing a simple, reliable, developer-friendly SMTP transport for MailPort.

## Goals

1. Implement `SmtpTransport` conforming to `MailTransport<SmtpProviderDetails>`.
2. Connect per-message, issue EHLO (with HELO fallback), upgrade TLS via STARTTLS, authenticate with SASL PLAIN / LOGIN, issue MAIL FROM, RCPT TO for single or multiple recipients, stream DATA with Uint8Array dot-stuffing, and send QUIT.
3. Enforce strict TLS certificate and hostname validation by default.
4. Correct phase-aware error delivery state classification (`not-sent`, `uncertain`, `sent`).
