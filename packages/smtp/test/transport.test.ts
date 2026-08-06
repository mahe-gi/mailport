import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MailCancelledError,
  MailProviderError,
  createMailer,
  prepareMessage,
} from '@mailport/core';
import { smtp } from '../src/index.js';
import { FakeSmtpServer } from './support/fake-smtp-server.js';

describe('SmtpTransport Integration', () => {
  let server: FakeSmtpServer;

  beforeEach(async () => {
    server = new FakeSmtpServer();
    await server.start();
  });

  afterEach(async () => {
    await server.stop();
  });

  it('sends email via SmtpTransport and receives server acceptance', async () => {
    const transport = smtp({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
      auth: {
        user: 'username',
        pass: 'password',
      },
    });

    const mailer = createMailer({ transport });

    const result = await mailer.send({
      from: 'sender@example.com',
      to: 'recipient@example.com',
      subject: 'Integration Test Email',
      text: 'Hello from MailPort SMTP Transport.',
    });

    expect(result.status).toBe('accepted');
    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0]?.address).toBe('recipient@example.com');

    expect(server.receivedMessages).toHaveLength(1);
    expect(server.receivedMessages[0]?.from).toBe('sender@example.com');
    expect(server.receivedMessages[0]?.recipients).toEqual(['recipient@example.com']);
    expect(server.receivedMessages[0]?.bodyBytes).toBeGreaterThan(50);
  });

  it('tracks per-recipient accepted and rejected outcomes for multiple recipients', async () => {
    await server.stop();
    server = new FakeSmtpServer({
      rcptOutcomes: {
        'good@example.com': 250,
        'bad@example.com': 550,
        'busy@example.com': 450,
      },
    });
    await server.start();

    const transport = smtp({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    const prepared = prepareMessage(
      {
        to: ['good@example.com', 'bad@example.com', 'busy@example.com'],
        subject: 'Multi-recipient Test',
        text: 'Testing recipient outcomes.',
      },
      { from: 'sender@example.com' },
    );

    const result = await transport.send(prepared, { attemptId: 'test-attempt-1' });

    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0]?.address).toBe('good@example.com');
    expect(result.rejected).toHaveLength(2);

    const rejectedAddrs = result.rejected.map((r) => r.address);
    expect(rejectedAddrs).toContain('bad@example.com');
    expect(rejectedAddrs).toContain('busy@example.com');

    const busyOutcome = result.rejected.find((r) => r.address === 'busy@example.com');
    expect(busyOutcome?.status).toBe('deferred');
  });

  it('throws MailProviderError without sending DATA if all recipients are rejected', async () => {
    await server.stop();
    server = new FakeSmtpServer({
      rcptOutcomes: {
        'bad1@example.com': 550,
        'bad2@example.com': 550,
      },
    });
    await server.start();

    const transport = smtp({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    const prepared = prepareMessage(
      {
        to: ['bad1@example.com', 'bad2@example.com'],
        subject: 'All Rejected',
        text: 'This should fail before DATA.',
      },
      { from: 'sender@example.com' },
    );

    await expect(transport.send(prepared, { attemptId: 'attempt-all-rejected' })).rejects.toThrow(
      MailProviderError,
    );

    expect(server.commands).not.toContain('DATA');
    expect(server.receivedMessages).toHaveLength(0);
  });

  it('handles cancellation via AbortSignal in SendContext', async () => {
    const transport = smtp({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    const prepared = prepareMessage(
      {
        to: 'recipient@example.com',
        subject: 'Cancelled Send',
        text: 'This will be cancelled.',
      },
      { from: 'sender@example.com' },
    );

    const controller = new AbortController();
    controller.abort(new Error('Pre-aborted send'));

    await expect(
      transport.send(prepared, { attemptId: 'cancel-attempt', signal: controller.signal }),
    ).rejects.toThrow(MailCancelledError);
  });

  it('validates connection successfully via validate() method', async () => {
    const transport = smtp({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
      auth: {
        user: 'username',
        pass: 'password',
      },
    });

    await expect(transport.validate()).resolves.toBeUndefined();
  });
});
