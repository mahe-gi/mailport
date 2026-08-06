import { describe, expect, it } from 'vitest';
import {
  MailAuthError,
  MailConnectionError,
  MailRateLimitError,
  MailUncertainError,
} from '@project-relay/core';
import { InMemoryTransport } from './in-memory-transport.js';
import { createTestMailer } from './test-mailer.js';
import { inboxHasMessage } from './matchers.js';

describe('InMemoryTransport & TestMailer', () => {
  it('stores sent messages in inbox cleanly and supports filtering', async () => {
    const mailer = createTestMailer({
      defaults: { from: 'test@example.com' },
    });

    await mailer.send({
      to: 'recipient@example.com',
      cc: 'cc@example.com',
      bcc: 'bcc@example.com',
      subject: 'Hello World',
      text: 'Body text',
      html: '<p>Body html</p>',
    });

    expect(mailer.transport.inbox.count).toBe(1);
    expect(mailer.transport.inbox.all()).toHaveLength(1);
    expect(mailer.transport.inbox.latest()?.subject).toBe('Hello World');

    expect(mailer.transport.inbox.messagesTo('recipient@example.com')).toHaveLength(1);
    expect(mailer.transport.inbox.messagesTo('cc@example.com')).toHaveLength(1);
    expect(mailer.transport.inbox.messagesTo('bcc@example.com')).toHaveLength(1);
    expect(mailer.transport.inbox.messagesTo('nobody@example.com')).toHaveLength(0);

    expect(mailer.transport.inbox.messagesWithSubject('Hello World')).toHaveLength(1);
    expect(mailer.transport.inbox.messagesWithSubject('Unknown')).toHaveLength(0);

    expect(
      inboxHasMessage(mailer.transport.inbox, {
        to: 'recipient@example.com',
        subject: 'Hello World',
        text: 'Body text',
        html: '<p>Body html</p>',
      }),
    ).toBe(true);

    expect(
      inboxHasMessage(mailer.transport.inbox, {
        to: 'recipient@example.com',
        subject: 'Wrong Subject',
      }),
    ).toBe(false);

    expect(
      inboxHasMessage(mailer.transport.inbox, {
        to: 'wrong@example.com',
      }),
    ).toBe(false);

    expect(
      inboxHasMessage(mailer.transport.inbox, {
        text: 'Wrong text',
      }),
    ).toBe(false);

    expect(
      inboxHasMessage(mailer.transport.inbox, {
        html: '<p>Wrong html</p>',
      }),
    ).toBe(false);

    mailer.transport.inbox.clear();
    expect(mailer.transport.inbox.count).toBe(0);
  });

  it('simulates rate limit error', async () => {
    const retryAfter = new Date(Date.now() + 60000);
    const mailer = createTestMailer({
      defaults: { from: 'test@example.com' },
      transportOptions: { outcome: { type: 'rate-limit', retryAfter } },
    });

    await expect(
      mailer.send({ to: 'user@example.com', subject: 'Rate limit', text: 'Hi' }),
    ).rejects.toThrow(MailRateLimitError);
  });

  it('simulates auth failure and connection failure outcomes', async () => {
    const authMailer = createTestMailer({
      defaults: { from: 'test@example.com' },
      transportOptions: { outcome: { type: 'auth-failure' } },
    });
    await expect(
      authMailer.send({ to: 'user@example.com', subject: 'Auth', text: 'Hi' }),
    ).rejects.toThrow(MailAuthError);

    const connMailer = createTestMailer({
      defaults: { from: 'test@example.com' },
      transportOptions: { outcome: { type: 'connection-failure' } },
    });
    await expect(
      connMailer.send({ to: 'user@example.com', subject: 'Conn', text: 'Hi' }),
    ).rejects.toThrow(MailConnectionError);

    const customErrMailer = createTestMailer({
      defaults: { from: 'test@example.com' },
      transportOptions: { outcome: { type: 'error', error: new Error('Custom transport error') } },
    });
    await expect(
      customErrMailer.send({ to: 'user@example.com', subject: 'Custom', text: 'Hi' }),
    ).rejects.toThrow('Custom transport error');
  });

  it('simulates uncertain failure state', async () => {
    const mailer = createTestMailer({
      defaults: { from: 'test@example.com' },
      transportOptions: { outcome: { type: 'uncertain' } },
    });

    await expect(
      mailer.send({ to: 'user@example.com', subject: 'Uncertain', text: 'Hi' }),
    ).rejects.toThrow(MailUncertainError);
  });

  it('simulates partial recipient rejection', async () => {
    const mailer = createTestMailer({
      defaults: { from: 'sender@example.com' },
      transportOptions: {
        outcome: { type: 'partial', rejectedAddresses: ['bad@example.com'] },
      },
    });

    const result = await mailer.send({
      to: ['good@example.com', 'bad@example.com'],
      subject: 'Partial test',
      text: 'Body',
    });

    expect(result.status).toBe('partially-accepted');
    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0]?.address).toBe('bad@example.com');
  });

  it('provides access to clock on transport', () => {
    const transport = new InMemoryTransport();
    expect(transport.clock).toBeDefined();
  });
});
