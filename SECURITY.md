# Security Policy for MailPort

## Supported Versions

| Version         | Supported          |
| --------------- | ------------------ |
| 0.0.x (Preview) | :white_check_mark: |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

To report a vulnerability privately:

1. Use [GitHub Private Vulnerability Reporting](https://github.com/mahe-gi/mailport/security/advisories/new) on the MailPort repository.
2. If GitHub Advisories are unavailable, submit a report via GitHub Security Advisories.

All reports will be acknowledged within 3 business days, and updates provided as fixes are developed.

## Security Best Practices in MailPort

- **Strict TLS Verification**: TLS certificate and hostname verification are enabled by default on all network connections.
- **Automatic Log Redaction**: `MailError` instances automatically redact passwords, API keys, bearer tokens, and secrets in `.toJSON()` and `util.inspect` representations.
- **Header Injection Protection**: CR/LF character sequences in address inputs, subject lines, header names, and header values are strictly rejected at the validation boundary.
