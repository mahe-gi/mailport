import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  MailAuthError,
  MailConnectionError,
  MailTlsError,
  MailUncertainError,
} from '@mailport/core';
import { SmtpConnection } from '../src/connection.js';
import { FakeSmtpServer } from './support/fake-smtp-server.js';

describe('SmtpConnection', () => {
  let server: FakeSmtpServer;

  beforeEach(async () => {
    server = new FakeSmtpServer();
    await server.start();
  });

  afterEach(async () => {
    await server.stop();
  });

  it('connects, receives 220 banner, and performs EHLO handshake', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'none',
    });

    const greeting = await conn.connect();
    expect(greeting.code).toBe(220);
    expect(server.commands.some((c) => c.startsWith('EHLO'))).toBe(true);

    await conn.quit();
  });

  it('upgrades connection via STARTTLS using trusted CA and re-runs EHLO post-TLS', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    await conn.connect();
    await conn.upgradeTls();

    expect(server.commands).toContain('STARTTLS');
    const ehloCount = server.commands.filter((c) => c.startsWith('EHLO')).length;
    expect(ehloCount).toBe(2);

    await conn.quit();
  });

  it('fails TLS verification when CA is missing or untrusted', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      // Missing ca: server.ca -> untrusted self-signed cert
    });

    await conn.connect();
    await expect(conn.upgradeTls()).rejects.toThrow(MailTlsError);
    conn.close();
  });

  it('authenticates successfully using AUTH PLAIN over STARTTLS', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
      auth: {
        user: 'username',
        pass: 'password',
        method: 'plain',
      },
    });

    await conn.connect();
    await conn.upgradeTls();
    await conn.authenticate();

    expect(conn.phase).toBe('authenticated');
    await conn.quit();
  });

  it('authenticates successfully using AUTH LOGIN over STARTTLS', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
      auth: {
        user: 'username',
        pass: 'password',
        method: 'login',
      },
    });

    await conn.connect();
    await conn.upgradeTls();
    await conn.authenticate();

    expect(conn.phase).toBe('authenticated');
    await conn.quit();
  });

  it('rejects authentication on unencrypted plaintext connection', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'none',
      auth: {
        user: 'username',
        pass: 'password',
      },
    });

    await conn.connect();
    await expect(conn.authenticate()).rejects.toThrow(MailAuthError);
    await conn.quit();
  });

  it('handles invalid authentication credentials with typed MailAuthError', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
      auth: {
        user: 'wrong-user',
        pass: 'wrong-pass',
      },
    });

    await conn.connect();
    await conn.upgradeTls();
    await expect(conn.authenticate()).rejects.toThrow(MailAuthError);
    await conn.quit();
  });

  it('fails with MailTlsError when STARTTLS capability is missing', async () => {
    await server.stop();
    server = new FakeSmtpServer({ starttlsDisabled: true });
    await server.start();

    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    await conn.connect();
    await expect(conn.upgradeTls()).rejects.toThrow(MailTlsError);
    conn.close();
  });

  it('classifies disconnect halfway through body as not-sent', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    await conn.connect();
    await conn.upgradeTls();
    await conn.mailFrom('sender@example.com');
    await conn.rcptTo('recipient@example.com');
    await conn.data();

    async function* disconnectingBody(): AsyncIterable<Uint8Array> {
      yield new TextEncoder().encode('Part 1\r\n');
      conn.close();
      yield new TextEncoder().encode('Part 2\r\n');
    }

    try {
      await conn.streamBody(disconnectingBody());
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(MailConnectionError);
      expect((err as MailConnectionError).deliveryState).toBe('not-sent');
    }
  });

  it('classifies cancellation halfway through body as not-sent', async () => {
    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    await conn.connect();
    await conn.upgradeTls();
    await conn.mailFrom('sender@example.com');
    await conn.rcptTo('recipient@example.com');
    await conn.data();

    const controller = new AbortController();

    async function* cancellableBody(): AsyncIterable<Uint8Array> {
      yield new TextEncoder().encode('Chunk 1\r\n');
      controller.abort(new Error('User cancelled send'));
      yield new TextEncoder().encode('Chunk 2\r\n');
    }

    try {
      await conn.streamBody(cancellableBody(), {
        signal: controller.signal,
        attemptId: 'test-cancel',
      });
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect((err as Error).name).toBe('MailCancelledError');
      expect((err as MailConnectionError).deliveryState).toBe('not-sent');
    }
  });

  it('classifies disconnect after terminator before final reply as uncertain', async () => {
    await server.stop();
    server = new FakeSmtpServer({ disconnectAtFinalReply: true });
    await server.start();

    const conn = new SmtpConnection({
      host: '127.0.0.1',
      port: server.port,
      tls: 'starttls',
      ca: server.ca,
    });

    await conn.connect();
    await conn.upgradeTls();
    await conn.mailFrom('sender@example.com');
    await conn.rcptTo('recipient@example.com');
    await conn.data();

    async function* simpleBody(): AsyncIterable<Uint8Array> {
      yield new TextEncoder().encode('Hello\r\n');
    }

    try {
      await conn.streamBody(simpleBody());
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(MailUncertainError);
      expect((err as MailUncertainError).deliveryState).toBe('uncertain');
    }
  });
});
