import { describe, expect, it, vi } from 'vitest';
import { Mailer } from './mailer.js';
import {
  MailAuthError,
  MailAuthorizationError,
  MailCancelledError,
  MailClosedError,
  MailConfigurationError,
  MailConnectionError,
  MailContentError,
  MailProviderError,
  MailProtocolError,
  MailRateLimitError,
  MailTlsError,
  MailUncertainError,
  MailValidationError,
  redactRecord,
} from './errors.js';
import type { MailTransport, PreparedMessage, SendContext, TransportResult } from './types.js';

function createSlowMockTransport(delayMs = 50): MailTransport {
  return {
    name: 'slow-mock',
    capabilities: {
      unicode: true,
      attachments: true,
      inlineAttachments: true,
      htmlBody: true,
      customHeaders: true,
    },
    send: async (msg: PreparedMessage, ctx: SendContext): Promise<TransportResult> => {
      if (ctx.signal?.aborted) {
        throw new MailCancelledError('Aborted', ctx.signal.reason);
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return {
        id: 'slow-id-1',
        accepted: msg.to.map((r) => ({ address: r.address, status: 'accepted' })),
        rejected: [],
      };
    },
    close: vi.fn(async () => {}),
  };
}

describe('Milestone 1 Edge Cases & Release Readiness Audit', () => {
  describe('Simultaneous Send Calls & Concurrency', () => {
    it('handles multiple simultaneous send calls without interference', async () => {
      const transport = createSlowMockTransport(20);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
      });

      const send1 = mailer.send({ to: 'user1@example.com', subject: 'Simultaneous 1', text: 'T1' });
      const send2 = mailer.send({ to: 'user2@example.com', subject: 'Simultaneous 2', text: 'T2' });
      const send3 = mailer.send({ to: 'user3@example.com', subject: 'Simultaneous 3', text: 'T3' });

      const results = await Promise.all([send1, send2, send3]);
      expect(results).toHaveLength(3);
      expect(results[0]?.status).toBe('accepted');
      expect(results[1]?.status).toBe('accepted');
      expect(results[2]?.status).toBe('accepted');
    });
  });

  describe('Send and Close Race Conditions & Repeated Close', () => {
    it('waits for active sends during close() before closing transport', async () => {
      const transport = createSlowMockTransport(40);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
      });

      const sendPromise = mailer.send({
        to: 'user@example.com',
        subject: 'In-flight',
        text: 'Body',
      });
      const closePromise = mailer.close();

      const result = await sendPromise;
      await closePromise;

      expect(result.status).toBe('accepted');
      expect(mailer.isClosed).toBe(true);
      expect(transport.close).toHaveBeenCalledOnce();
    });

    it('handles repeated close() calls safely without error', async () => {
      const transport = createSlowMockTransport(10);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
      });

      const c1 = mailer.close();
      const c2 = mailer.close();
      const c3 = mailer.close();

      await Promise.all([c1, c2, c3]);
      expect(mailer.isClosed).toBe(true);
      expect(transport.close).toHaveBeenCalledOnce();
    });

    it('rejects new send calls immediately when close is in progress', async () => {
      const transport = createSlowMockTransport(50);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
      });

      const activeSend = mailer.send({ to: 'user1@example.com', subject: 'Active', text: 'Body' });
      const closePromise = mailer.close();

      await expect(
        mailer.send({ to: 'user2@example.com', subject: 'Post-close', text: 'Body' }),
      ).rejects.toThrow(MailClosedError);

      await activeSend;
      await closePromise;
    });
  });

  describe('Cancellation Edge Cases', () => {
    it('rejects immediately when signal is already aborted prior to send', async () => {
      const transport = createSlowMockTransport(10);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
      });

      const controller = new AbortController();
      controller.abort(new Error('Pre-aborted'));

      await expect(
        mailer.send(
          { to: 'user@example.com', subject: 'Pre-aborted', text: 'Body' },
          { signal: controller.signal },
        ),
      ).rejects.toThrow(MailCancelledError);
    });

    it('handles transport ignoring AbortSignal gracefully', async () => {
      const ignoringTransport: MailTransport = {
        name: 'ignoring-transport',
        capabilities: {
          unicode: true,
          attachments: true,
          inlineAttachments: true,
          htmlBody: true,
          customHeaders: true,
        },
        send: async (msg: PreparedMessage) => {
          // Ignores ctx.signal intentionally
          return {
            id: 'ignoring-1',
            accepted: msg.to.map((r) => ({ address: r.address, status: 'accepted' })),
            rejected: [],
          };
        },
      };

      const mailer = new Mailer({
        transport: ignoringTransport,
        defaults: { from: 'sender@example.com' },
      });

      const controller = new AbortController();
      controller.abort(new Error('Aborted'));

      await expect(
        mailer.send(
          { to: 'user@example.com', subject: 'Ignored', text: 'Body' },
          { signal: controller.signal },
        ),
      ).rejects.toThrow(MailCancelledError);
    });
  });

  describe('Hook Failures & Logger Resiliency', () => {
    it('propagates error if onBeforeSend hook throws', async () => {
      const transport = createSlowMockTransport(10);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
        hooks: {
          onBeforeSend: () => {
            throw new Error('Hook beforeSend error');
          },
        },
      });

      await expect(
        mailer.send({ to: 'user@example.com', subject: 'Hook throw', text: 'Text' }),
      ).rejects.toThrow('Hook beforeSend error');
    });

    it('does not swallow send result if onAfterSend hook throws', async () => {
      const transport = createSlowMockTransport(10);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
        hooks: {
          onAfterSend: () => {
            throw new Error('Hook afterSend error');
          },
        },
      });

      await expect(
        mailer.send({ to: 'user@example.com', subject: 'After throw', text: 'Text' }),
      ).rejects.toThrow('Hook afterSend error');
    });

    it('safely catches onError hook exceptions so original error is thrown', async () => {
      const throwingTransport: MailTransport = {
        name: 'throwing',
        capabilities: {
          unicode: true,
          attachments: true,
          inlineAttachments: true,
          htmlBody: true,
          customHeaders: true,
        },
        send: async () => {
          throw new MailConnectionError('Primary connection error');
        },
      };

      const mailer = new Mailer({
        transport: throwingTransport,
        defaults: { from: 'sender@example.com' },
        hooks: {
          onError: () => {
            throw new Error('Secondary onError hook error');
          },
        },
      });

      await expect(
        mailer.send({ to: 'user@example.com', subject: 'Error hook', text: 'Text' }),
      ).rejects.toThrow(MailConnectionError);
    });

    it('protects send execution if logger throws exceptions', async () => {
      const transport = createSlowMockTransport(10);
      const failingLogger = {
        debug: () => {},
        info: () => {
          throw new Error('Logger disk full');
        },
        warn: () => {},
        error: () => {},
      };

      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
        logger: failingLogger,
      });

      const result = await mailer.send({
        to: 'user@example.com',
        subject: 'Failing logger',
        text: 'Text',
      });
      expect(result.status).toBe('accepted');
    });
  });

  describe('Caller Mutation Immutability', () => {
    it('prevents caller array mutation from affecting prepared message', async () => {
      const transport = createSlowMockTransport(10);
      const mailer = new Mailer({
        transport,
        defaults: { from: 'sender@example.com' },
      });

      const mutableTo = [{ name: 'Alice', address: 'alice@example.com' }];
      const mutableHeaders = { 'X-Custom-Header': 'InitialValue' };

      const sendPromise = mailer.send({
        to: mutableTo,
        subject: 'Mutation Test',
        text: 'Body',
        headers: mutableHeaders,
      });

      mutableTo.push({ name: 'Hacker', address: 'hacker@example.com' });
      mutableHeaders['X-Custom-Header'] = 'MutatedValue';

      const result = await sendPromise;
      expect(result.accepted).toHaveLength(1);
      expect(result.accepted[0]?.address).toBe('alice@example.com');
    });
  });

  describe('MailError Subclasses Verification', () => {
    it('verifies properties on every MailError subclass', () => {
      const configErr = new MailConfigurationError('Config invalid');
      expect(configErr.code).toBe('ERR_MAIL_CONFIG');
      expect(configErr.category).toBe('configuration');
      expect(configErr.retryable).toBe(false);
      expect(configErr.deliveryState).toBe('not-sent');

      const valErr = new MailValidationError('Validation failed');
      expect(valErr.code).toBe('ERR_MAIL_VALIDATION');
      expect(valErr.category).toBe('validation');

      const authErr = new MailAuthError('Auth failed');
      expect(authErr.code).toBe('ERR_MAIL_AUTH');
      expect(authErr.category).toBe('authentication');

      const authzErr = new MailAuthorizationError('Unauthorized');
      expect(authzErr.code).toBe('ERR_MAIL_AUTHORIZATION');
      expect(authzErr.category).toBe('authorization');

      const connErr = new MailConnectionError('Connection failed');
      expect(connErr.code).toBe('ERR_MAIL_CONNECTION');
      expect(connErr.category).toBe('connection');
      expect(connErr.retryable).toBe(true);

      const tlsErr = new MailTlsError('TLS error');
      expect(tlsErr.code).toBe('ERR_MAIL_TLS');
      expect(tlsErr.category).toBe('tls');

      const protoErr = new MailProtocolError('Protocol error');
      expect(protoErr.code).toBe('ERR_MAIL_PROTOCOL');
      expect(protoErr.category).toBe('protocol');

      const rateErr = new MailRateLimitError('Rate limit', new Date());
      expect(rateErr.code).toBe('ERR_MAIL_RATE_LIMIT');
      expect(rateErr.category).toBe('rate-limit');
      expect(rateErr.retryable).toBe(true);

      const providerErr = new MailProviderError('Provider error', true, 'uncertain');
      expect(providerErr.code).toBe('ERR_MAIL_PROVIDER');
      expect(providerErr.category).toBe('provider');

      const contentErr = new MailContentError('Content error');
      expect(contentErr.code).toBe('ERR_MAIL_CONTENT');
      expect(contentErr.category).toBe('content');

      const cancelErr = new MailCancelledError();
      expect(cancelErr.code).toBe('ERR_MAIL_CANCELLED');
      expect(cancelErr.category).toBe('cancelled');

      const uncertainErr = new MailUncertainError();
      expect(uncertainErr.code).toBe('ERR_MAIL_UNCERTAIN');
      expect(uncertainErr.category).toBe('uncertain');
      expect(uncertainErr.retryable).toBe(false);

      const closedErr = new MailClosedError();
      expect(closedErr.code).toBe('ERR_MAIL_CLOSED');
      expect(closedErr.category).toBe('configuration');
    });

    it('handles circular objects in error details without stack overflow', () => {
      const circular: Record<string, unknown> = { key: 'normal' };
      circular['self'] = circular;

      const redacted = redactRecord(circular);
      expect(redacted['key']).toBe('normal');
      expect(redacted['self']).toEqual({ _circular: '[CIRCULAR]' });
    });
  });
});
