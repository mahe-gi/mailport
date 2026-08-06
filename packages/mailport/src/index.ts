// Re-export core primitives
export * from '@mailport/core';

// Re-export MIME builder
export { createMimeMessage } from '@mailport/mime';

// Re-export SMTP transport
export { smtp, SmtpTransport } from '@mailport/smtp';
export type { SmtpTransportOptions, SmtpProviderDetails } from '@mailport/smtp';

// Re-export Testing utilities
export { InMemoryTransport, InMemoryInbox, createTestMailer } from '@mailport/testing';
export type { InMemoryTransportOptions } from '@mailport/testing';
