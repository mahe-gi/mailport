# RFC: MailPort Doctor CLI (`npx mailport doctor`)

- **Status**: Proposed
- **Author**: Senior Staff Engineer / Open-Source Maintainer
- **Target Release**: 0.1.0

---

## 1. Context & Motivation

SMTP configuration failures (such as STARTTLS negotiation errors, bad SASL credentials, port blocking by cloud providers, or incorrect DNS records) are among the most common friction points for developers setting up email delivery.

`npx mailport doctor` provides an interactive diagnostic CLI command that validates environment configuration, DNS MX/SPF/DKIM records, TCP socket reachability, TLS handshakes, SASL authentication, and MIME streaming pipeline readiness without transmitting email to external recipients.

---

## 2. Proposed Command Specification

```bash
npx mailport doctor [options]
```

### Supported CLI Options

- `--host <hostname>`: Target SMTP server host (defaults to `process.env.SMTP_HOST`).
- `--port <number>`: Target SMTP port (defaults to 587 or 465).
- `--tls <mode>`: TLS mode (`starttls` | `implicit` | `none`).
- `--user <username>`: SMTP authentication username.
- `--pass <password>`: SMTP authentication password.
- `--from <address>`: Envelope sender address to test `MAIL FROM`.
- `--to <address>`: Envelope recipient address to test `RCPT TO` (aborts before `DATA`).
- `--json`: Output diagnostic summary in structured JSON format.

---

## 3. Diagnostic Verification Sequence

```
1. Configuration Shape Validation
   ├─► Check required host, port, TLS, and auth options
   └─► Verify environment variables (.env / process.env)

2. DNS Resolution Check
   ├─► Resolve A / AAAA records for SMTP host
   └─► Verify MX records for sender domain

3. Network Connectivity & TCP Socket Check
   ├─► Establish TCP connection to host:port
   └─► Measure round-trip handshake time (RTT)

4. SMTP Greeting & EHLO Handshake
   ├─► Read 220 server banner
   ├─► Issue EHLO handshake
   └─► Inspect advertised server capabilities (STARTTLS, AUTH, SIZE)

5. TLS Upgrade & Certificate Inspection
   ├─► Issue STARTTLS command (if mode is 'starttls')
   ├─► Perform TLS socket handshake
   ├─► Verify certificate validity, expiration, and hostname match
   └─► Issue post-TLS EHLO re-handshake

6. SASL Authentication Dry-Run
   ├─► Test AUTH PLAIN / LOGIN with provided credentials
   └─► Verify 235 Authentication Successful response

7. Sender & Recipient Acceptance Dry-Run
   ├─► Test MAIL FROM:<sender>
   ├─► Test RCPT TO:<recipient>
   └─► Issue RSET (resets SMTP transaction BEFORE DATA command)

8. MIME Pipeline & Memory Benchmark
   ├─► Instantiate `createMimeMessage` with test payload
   └─► Benchmark 10 MB chunk emission and peak heap delta

9. Clean Shutdown
   └─► Issue QUIT and close socket
```

---

## 4. Non-Negotiable Safety & Privacy Rules

1. **Zero Unsolicited Messages**: `mailport doctor` **MUST NEVER** send a message payload or issue the `DATA` command unless explicitly requested with a `--send-test-email` flag.
2. **Zero Credential Logging**: Passwords, API tokens, and authorization headers **MUST NEVER** be logged to stdout, stderr, or JSON reports.
3. **Redacted Outputs**: Sensitive email addresses and hostnames are sanitized in public reports.

---

## 5. Sample Terminal Output

```
MailPort Doctor v0.1.0 — SMTP & MIME Diagnostic Tool

[✓] 1. Configuration Shape    : Valid (host=smtp.example.com, port=587, tls=starttls)
[✓] 2. DNS Resolution         : Resolved 93.184.216.34 (RTT 12 ms)
[✓] 3. TCP Connectivity       : Connected to smtp.example.com:587 (RTT 24 ms)
[✓] 4. SMTP Greeting          : Received 220 smtp.example.com ESMTP Ready
[✓] 5. TLS Handshake          : STARTTLS upgraded (TLS 1.3, Cert valid until 2027-01-01)
[✓] 6. SASL Authentication    : AUTH PLAIN accepted (235 2.7.0 Authentication successful)
[✓] 7. Envelope Acceptance    : MAIL FROM & RCPT TO accepted (Transaction reset via RSET)
[✓] 8. MIME Pipeline          : 10 MB stream generated cleanly (Peak heap delta: 4.2 MB)

RESULT: MailPort SMTP configuration is 100% healthy and ready for send calls.
```
