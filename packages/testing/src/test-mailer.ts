import { createMailer } from '@project-relay/core';
import type { Mailer, MailerOptions } from '@project-relay/core';
import { InMemoryTransport } from './in-memory-transport.js';
import type { InMemoryTransportOptions } from './in-memory-transport.js';

export interface TestMailer extends Mailer {
  readonly transport: InMemoryTransport;
}

/**
 * Creates a Mailer configured with InMemoryTransport for testing.
 */
export function createTestMailer(
  options?: Omit<MailerOptions, 'transport'> & {
    transportOptions?: InMemoryTransportOptions;
  },
): TestMailer {
  const transport = new InMemoryTransport(options?.transportOptions);
  const mailer = createMailer({
    ...options,
    transport,
  }) as TestMailer;

  Object.defineProperty(mailer, 'transport', {
    value: transport,
    writable: false,
    configurable: false,
    enumerable: true,
  });

  return mailer;
}
