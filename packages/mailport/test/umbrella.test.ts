import { describe, expect, it } from 'vitest';
import { InMemoryTransport, Mailer, createMimeMessage, smtp } from '../src/index.js';

describe('mailport umbrella package', () => {
  it('re-exports Mailer and InMemoryTransport', async () => {
    const transport = new InMemoryTransport();
    const mailer = new Mailer({ transport });

    const result = await mailer.send({
      from: 'sender@example.com',
      to: 'recipient@example.com',
      subject: 'Umbrella Test',
      text: 'Testing umbrella exports.',
    });

    expect(result.accepted).toHaveLength(1);
    expect(transport.inbox.count).toBe(1);
  });

  it('re-exports smtp factory function', () => {
    const transport = smtp({
      host: '127.0.0.1',
      port: 587,
      tls: 'none',
    });

    expect(transport.name).toBe('smtp');
  });

  it('re-exports createMimeMessage function', () => {
    expect(typeof createMimeMessage).toBe('function');
  });
});
