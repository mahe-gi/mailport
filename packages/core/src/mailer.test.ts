import { describe, expect, it, vi } from 'vitest';
import { Mailer } from './mailer.js';
import { MailCancelledError, MailClosedError, MailConfigurationError } from './errors.js';
import type { MailTransport, PreparedMessage, SendContext, TransportResult } from './types.js';

class MockClock {
  #time = 1000;
  now(): number {
    return this.#time;
  }
  advance(ms: number): void {
    this.#time += ms;
  }
  date(): Date {
    return new Date(this.#time);
  }
}

class MockIdSource {
  #counter = 0;
  generateId(): string {
    this.#counter++;
    return `test-id-${this.#counter}`;
  }
}

function createMockTransport(): MailTransport {
  return {
    name: 'mock-transport',
    capabilities: {
      unicode: true,
      attachments: true,
      inlineAttachments: true,
      htmlBody: true,
      customHeaders: true,
    },
    send: vi.fn(async (msg: PreparedMessage, _ctx: SendContext): Promise<TransportResult> => {
      return {
        id: 'msg-123',
        accepted: msg.to.map((addr) => ({ address: addr.address, status: 'accepted' })),
        rejected: [],
      };
    }),
    close: vi.fn(async () => {}),
  };
}

describe('Mailer', () => {
  it('throws MailConfigurationError on invalid construction options', () => {
    // @ts-expect-error invalid options
    expect(() => new Mailer({})).toThrow(MailConfigurationError);
  });

  it('sends message using deterministic clock and ID source', async () => {
    const clock = new MockClock();
    const idSource = new MockIdSource();
    const transport = createMockTransport();

    const mailer = new Mailer({
      transport,
      defaults: { from: 'sender@example.com' },
      clock,
      idSource,
    });

    const result = await mailer.send({
      to: 'recipient@example.com',
      subject: 'Test Subject',
      text: 'Test body',
    });

    expect(result.id).toBe('msg-123');
    expect(result.status).toBe('accepted');
    expect(result.transport).toBe('mock-transport');
    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0]?.address).toBe('recipient@example.com');
  });

  it('triggers lifecycle hooks during send flow', async () => {
    const transport = createMockTransport();
    const onBeforeSend = vi.fn();
    const onAfterSend = vi.fn();

    const mailer = new Mailer({
      transport,
      defaults: { from: 'sender@example.com' },
      hooks: { onBeforeSend, onAfterSend },
    });

    await mailer.send({ to: 'user@example.com', subject: 'Hooks', text: 'Testing hooks' });

    expect(onBeforeSend).toHaveBeenCalledOnce();
    expect(onAfterSend).toHaveBeenCalledOnce();
  });

  it('handles cancellation via AbortSignal', async () => {
    const transport = createMockTransport();
    const mailer = new Mailer({
      transport,
      defaults: { from: 'sender@example.com' },
    });

    const controller = new AbortController();
    controller.abort(new Error('User cancelled'));

    await expect(
      mailer.send(
        { to: 'user@example.com', subject: 'Cancel me', text: 'Body' },
        { signal: controller.signal },
      ),
    ).rejects.toThrow(MailCancelledError);
  });

  it('enforces graceful close behavior and rejects sends post-close', async () => {
    const transport = createMockTransport();
    const mailer = new Mailer({
      transport,
      defaults: { from: 'sender@example.com' },
    });

    await mailer.close();
    expect(mailer.isClosed).toBe(true);

    await expect(
      mailer.send({ to: 'user@example.com', subject: 'Post close', text: 'Body' }),
    ).rejects.toThrow(MailClosedError);
  });
});
